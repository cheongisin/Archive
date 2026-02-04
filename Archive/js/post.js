App.post = {
  init() {},
  getWritableCategories() {
    const user = App.state.currentUser;
    const allowNotice = user && (user.role === "admin" || user.role === "subadmin");
    return App.board.categories.filter((c) => c !== "전체" && (allowNotice || c !== "공지"));
  },
  inlineKey: "archive_inline_images",
  getInlineImages() {
    return App.storage.get(this.inlineKey, {});
  },
  saveInlineImage(dataUrl) {
    const store = this.getInlineImages();
    const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    store[id] = dataUrl;
    App.storage.set(this.inlineKey, store);
    return id;
  },
  renderContent(content) {
    const pattern = /\[\[(img|imgid):([^\]]+)\]\]/g;
    let result = "";
    let lastIndex = 0;
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const textChunk = content.slice(lastIndex, match.index);
      result += App.util.escapeHtml(textChunk).replace(/\n/g, "<br>");
      const type = match[1];
      const value = match[2];
      const src = type === "imgid" ? this.getInlineImages()[value] : value;
      result += `<img src="${src}" alt="inline-image" />`;
      lastIndex = pattern.lastIndex;
    }
    result += App.util.escapeHtml(content.slice(lastIndex)).replace(/\n/g, "<br>");
    return result;
  },
  insertInlineImages(files, textarea) {
    if (!files || !files.length || !textarea) return;
    const readers = Array.from(files).map((file) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    }));
    Promise.all(readers).then((images) => {
      const tokens = images
        .map((src) => {
          const id = this.saveInlineImage(src);
          return `\n[[imgid:${id}]]\n`;
        })
        .join("");
      textarea.value += tokens;
    });
  },
  open(postId, focusCommentId, options = {}) {
    if (postId === "new") {
      this.currentId = null;
      this.openCreate();
      if (!options.fromHash) App.router.updateHash("post", { postId: "new" });
      return;
    }
    const posts = App.storage.getPosts();
    const post = posts.find((p) => p.id === postId);
    if (!post) return;

    this.currentId = postId;
    this.countView(postId);
    App.router.show("post");
    App.util.setText(App.util.qs("#viewTitle"), "게시글");
    App.util.setText(App.util.qs("#breadcrumb"), "Home / 게시글");

    const container = App.util.qs("#postContainer");
    const isOwner = App.state.currentUser?.id === post.writerId;
    const isAdmin = App.state.currentUser?.role === "admin";

    const writerLabel = App.util.escapeHtml(App.admin.formatWriter(post.writerNickname, post.writerId));
    const writerUser = App.storage.getUsers().find((u) => u.id === post.writerId);
    const writerAvatar = writerUser && writerUser.profileImage ? writerUser.profileImage : "";
    container.innerHTML = `
      <div class="post">
        <h2><span class="post__category-tag">[${App.util.escapeHtml(post.category)}]</span> ${App.util.escapeHtml(post.title)}</h2>
        <div class="post__meta">
          <span class="post__meta-avatar" style="${writerAvatar ? `background-image:url('${writerAvatar}')` : ""}"></span>
          <button class="writer-link" type="button" data-user="${post.writerId}">${writerLabel}</button>
          · ${App.util.formatDate(post.createdAt)} · 조회 ${post.views}
        </div>
        <div id="postProfileTab" class="post-profile-tab hidden"></div>
        <div class="post__body">${this.renderContent(post.content)}</div>
        <div class="post__images">
          ${post.images.map((src) => `<img src="${src}" alt="image" />`).join("")}
        </div>
        <div class="post__actions">
          <button class="btn" data-reaction="like" data-type="post" data-id="${post.id}">좋아요 ${post.likes}</button>
          ${(isOwner || isAdmin) ? `<button class="btn" id="editPostBtn">수정</button><button class="btn" id="deletePostBtn">삭제</button>` : ""}
          <button class="btn" id="backToBoard">목록</button>
        </div>
        <div id="commentSection"></div>
      </div>
    `;

    App.reaction.bind(container);
    App.comment.render(postId, focusCommentId);

    const back = App.util.qs("#backToBoard");
    if (back) back.addEventListener("click", () => App.navigate("board"));

    if (isOwner || isAdmin) {
      const editBtn = App.util.qs("#editPostBtn");
      const deleteBtn = App.util.qs("#deletePostBtn");
      if (editBtn) editBtn.addEventListener("click", () => this.openEdit(postId));
      if (deleteBtn) deleteBtn.addEventListener("click", () => this.remove(postId));
    }

    const profileTab = App.util.qs("#postProfileTab");
    App.util.qsa(".writer-link", container).forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const userId = btn.getAttribute("data-user");
        if (!profileTab) return;
        profileTab.classList.remove("hidden");
        profileTab.innerHTML = `
          <span>프로필 보기</span>
          <button class="btn" id="openUserProfile" type="button">열기</button>
        `;
        const openBtn = App.util.qs("#openUserProfile", profileTab);
        if (openBtn) openBtn.addEventListener("click", () => {
          App.navigate("user-profile", { userId, tab: "posts" });
        });
      });
    });

    if (!options.fromHash) App.router.updateHash("post", { postId, commentId: focusCommentId });
  },
  openCreate() {
    App.router.show("post");
    const container = App.util.qs("#postContainer");
    const isNoticeMode = App.state.route === "notice" || App.state.board.category === "공지";
    const categories = isNoticeMode ? ["공지"] : this.getWritableCategories();
    container.innerHTML = `
      <div class="post-edit">
        <h2>새 글 작성</h2>
        <label>카테고리</label>
        <select id="postCategory">${categories.map((c) => `<option value="${c}">${c}</option>`).join("")}</select>
        <label>제목</label>
        <input id="postTitle" type="text" />
        <label>내용</label>
        <textarea id="postContent" rows="8"></textarea>
        <div class="post-inline">
          <label>본문 이미지 삽입</label>
          <input id="postInlineImages" type="file" multiple />
          <button class="btn" id="insertInlineImagesBtn">본문에 삽입</button>
        </div>
        <label>이미지</label>
        <input id="postImages" type="file" multiple />
        <div class="post__actions">
          <button class="btn primary" id="savePostBtn">저장</button>
          <button class="btn" id="cancelPostBtn">취소</button>
        </div>
      </div>
    `;
    App.util.qs("#savePostBtn").addEventListener("click", () => this.save());
    App.util.qs("#cancelPostBtn").addEventListener("click", () => App.navigate("board"));
    App.util.qs("#insertInlineImagesBtn").addEventListener("click", () => {
      const files = App.util.qs("#postInlineImages").files;
      const textarea = App.util.qs("#postContent");
      this.insertInlineImages(files, textarea);
    });
    if (isNoticeMode) {
      const select = App.util.qs("#postCategory");
      if (select) {
        select.value = "공지";
        select.disabled = true;
      }
    }
  },
  openEdit(postId) {
    const post = App.storage.getPosts().find((p) => p.id === postId);
    if (!post) return;
    App.router.show("post");
    const container = App.util.qs("#postContainer");
    container.innerHTML = `
      <div class="post-edit">
        <h2>게시글 수정</h2>
        <label>카테고리</label>
        <select id="postCategory">${this.getWritableCategories().map((c) => `<option value="${c}" ${post.category === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        <label>제목</label>
        <input id="postTitle" type="text" value="${App.util.escapeHtml(post.title)}" />
        <label>내용</label>
        <textarea id="postContent" rows="8"></textarea>
        <div class="post-inline">
          <label>본문 이미지 삽입</label>
          <input id="postInlineImages" type="file" multiple />
          <button class="btn" id="insertInlineImagesBtn">본문에 삽입</button>
        </div>
        <label>이미지 추가</label>
        <input id="postImages" type="file" multiple />
        <div class="post__actions">
          <button class="btn primary" id="savePostBtn">저장</button>
          <button class="btn" id="cancelPostBtn">취소</button>
        </div>
      </div>
    `;
    App.util.qs("#postContent").value = post.content;
    App.util.qs("#savePostBtn").addEventListener("click", () => this.save(postId));
    App.util.qs("#cancelPostBtn").addEventListener("click", () => this.open(postId));
    App.util.qs("#insertInlineImagesBtn").addEventListener("click", () => {
      const files = App.util.qs("#postInlineImages").files;
      const textarea = App.util.qs("#postContent");
      this.insertInlineImages(files, textarea);
    });
  },
  save(postId = null) {
    const title = App.util.qs("#postTitle").value.trim();
    const content = App.util.qs("#postContent").value.trim();
    const category = App.util.qs("#postCategory").value;
    const files = App.util.qs("#postImages").files;
    if (!title || !content) return;
    if (category === "공지") {
      const user = App.state.currentUser;
      if (!user || (user.role !== "admin" && user.role !== "subadmin")) {
        alert("공지사항은 관리자/부관리자만 작성할 수 있습니다.");
        return;
      }
    }

    const readFiles = files.length
      ? Promise.all(Array.from(files).map((file) => new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        })))
      : Promise.resolve([]);

    readFiles.then((images) => {
      const posts = App.storage.getPosts();
      if (postId) {
        const target = posts.find((p) => p.id === postId);
        if (!target) return;
        target.title = title;
        target.content = content;
        target.category = category;
        target.images = [...target.images, ...images];
        target.updatedAt = new Date().toISOString();
        App.storage.savePosts(posts);
        this.openPostAfterSave(postId);
      } else {
        const newPost = {
          id: `p${Date.now()}`,
          category,
          title,
          content,
          writerId: App.state.currentUser.id,
          writerNickname: App.state.currentUser.nickname,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          likes: 0,
          dislikes: 0,
          views: 0,
          images
        };
        posts.unshift(newPost);
        App.storage.savePosts(posts);
        this.openPostAfterSave(newPost.id);
      }
    });
  },
  openPostAfterSave(postId) {
    App.board.render();
    this.open(postId);
  },
  remove(postId) {
    const posts = App.storage.getPosts().filter((p) => p.id !== postId);
    App.storage.savePosts(posts);
    App.navigate("board");
  },
  countView(postId) {
    const user = App.state.currentUser;
    if (!user) return;
    const views = App.storage.getViews();
    if (!views[user.id]) views[user.id] = {};
    if (views[user.id][postId]) return;

    views[user.id][postId] = true;
    App.storage.saveViews(views);

    const posts = App.storage.getPosts();
    const post = posts.find((p) => p.id === postId);
    if (post) {
      post.views += 1;
      App.storage.savePosts(posts);
    }
  }
};
