App.profile = {
  init() {
    const saveImageBtn = App.util.qs("#saveProfileImage");

    if (saveImageBtn) saveImageBtn.addEventListener("click", () => this.updateImage());
  },
  render() {
    const user = App.state.currentUser;
    if (!user) return;

    const avatar = App.util.qs("#profileAvatar");
    if (avatar) avatar.style.backgroundImage = user.profileImage ? `url(${user.profileImage})` : "";
    const nicknameInput = App.util.qs("#profileNickname");
    if (nicknameInput) nicknameInput.value = user.nickname;

    const posts = App.storage.getPosts().filter((p) => p.writerId === user.id);
    const comments = App.storage.getComments();
    const myComments = [];
    Object.values(comments).forEach((list) => {
      const stack = [...list];
      while (stack.length) {
        const node = stack.pop();
        if (node.writerId === user.id) myComments.push(node);
        if (node.children) stack.push(...node.children);
      }
    });

    const postList = App.util.qs("#myPosts");
    const commentList = App.util.qs("#myComments");
    postList.innerHTML = posts
      .map((p) => `
        <li class="profile-list__row">
          <a href="#" data-post="${p.id}" class="profile-list__title">${App.util.escapeHtml(p.title)}</a>
          <span class="profile-list__cell">${p.likes}</span>
          <span class="profile-list__cell">${p.views}</span>
          <span class="profile-list__cell">${App.util.formatDate(p.createdAt)}</span>
        </li>
      `)
      .join("");
    commentList.innerHTML = myComments
      .map((c) => `
        <li class="profile-list__row">
          <a href="#" data-post="${c.postId}" data-comment="${c.id}" class="profile-list__title">${App.util.escapeHtml(this.getPostTitle(c.postId))}</a>
          <span class="profile-list__cell">${App.util.escapeHtml(c.content)}</span>
          <span class="profile-list__cell">${c.likes}</span>
          <span class="profile-list__cell">${App.util.formatDate(c.createdAt)}</span>
        </li>
      `)
      .join("");

    const summary = App.util.qs("#profileSummary");
    if (summary) {
      summary.innerHTML = `
        <div class="profile-summary__card">
          <div class="profile-summary__header">
            <div class="profile-summary__label">닉네임</div>
            <button id="saveNickname" class="btn profile-summary__btn">수정</button>
          </div>
          <div class="profile-summary__value">${App.util.escapeHtml(user.nickname)}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">아이디</div>
          <div class="profile-summary__value">${App.util.escapeHtml(user.id)}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">이름</div>
          <div class="profile-summary__value">${App.util.escapeHtml(user.name)}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">군번</div>
          <div class="profile-summary__value">${App.util.escapeHtml(user.serviceNo || "-")}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">등급</div>
          <div class="profile-summary__value">${user.role === "admin" ? "관리자" : (user.role === "subadmin" ? "부관리자" : "사용자")}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">최근 접속</div>
          <div class="profile-summary__value">${user.lastLoginAt ? App.util.formatDate(user.lastLoginAt) : "-"}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">작성 글 수</div>
          <div class="profile-summary__value">${posts.length}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">작성 댓글 수</div>
          <div class="profile-summary__value">${myComments.length}</div>
        </div>
      `;
    }

    const saveNicknameBtn = App.util.qs("#saveNickname");
    if (saveNicknameBtn) saveNicknameBtn.addEventListener("click", () => this.updateNickname());

    App.util.qsa("#myPosts a").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const postId = link.getAttribute("data-post");
        App.navigate("post", { postId });
      });
    });

    App.util.qsa("#myComments a").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const postId = link.getAttribute("data-post");
        const commentId = link.getAttribute("data-comment");
        App.navigate("post", { postId, commentId });
      });
    });
  },
  getPostTitle(postId) {
    const post = App.storage.getPosts().find((p) => p.id === postId);
    return post ? post.title : "(알 수 없음)";
  },
  updateImage() {
    const input = App.util.qs("#profileImageInput");
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const users = App.storage.getUsers();
      const user = users.find((u) => u.id === App.state.currentUser.id);
      if (!user) return;
      user.profileImage = reader.result;
      App.storage.saveUsers(users);
      App.state.currentUser = user;
      App.storage.saveSession(user);
      App.ui.updateSidebar(user);
      this.render();
    };
    reader.readAsDataURL(file);
  },
  updateNickname() {
    const newNickname = App.util.qs("#profileNickname").value.trim();
    const msg = App.util.qs("#nicknameCooldown");
    const user = App.state.currentUser;
    if (!user || newNickname.length === 0) return;

    const now = new Date();
    if (user.nicknameUpdatedAt) {
      const last = new Date(user.nicknameUpdatedAt);
      const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
      if (diffDays < 30) {
        App.util.setText(msg, `닉네임 변경은 ${30 - diffDays}일 후 가능합니다.`);
        return;
      }
    }

    const users = App.storage.getUsers();
    if (users.some((u) => u.nickname === newNickname && u.id !== user.id)) {
      App.util.setText(msg, "이미 사용 중인 닉네임입니다.");
      return;
    }

    const target = users.find((u) => u.id === user.id);
    if (!target) return;
    target.nickname = newNickname;
    target.nicknameUpdatedAt = now.toISOString();
    App.storage.saveUsers(users);

    App.state.currentUser = target;
    App.storage.saveSession(target);
    App.ui.updateSidebar(target);
    App.util.setText(msg, "닉네임이 변경되었습니다.");
  }
};

App.publicProfile = {
  render(userId, tab = "posts") {
    const container = App.util.qs("#publicProfile");
    if (!container) return;

    const users = App.storage.getUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) {
      container.innerHTML = `
        <div class="profile-view__section">
          <h2>사용자 프로필</h2>
          <p>해당 사용자를 찾을 수 없습니다.</p>
        </div>
      `;
      return;
    }

    const posts = App.storage.getPosts().filter((p) => p.writerId === user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const commentList = this.getUserComments(user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const avatarStyle = user.profileImage ? `style="background-image: url('${user.profileImage}')"` : "";
    const safeTab = tab === "comments" ? "comments" : "posts";

    container.innerHTML = `
      <div class="public-profile__header">
        <div class="profile-view__avatar" ${avatarStyle}></div>
        <div>
          <div class="public-profile__name">${App.util.escapeHtml(user.nickname)} 님 프로필</div>
          <div class="public-profile__sub">아이디: ${App.util.escapeHtml(user.id)}</div>
        </div>
      </div>
      <div class="profile-view__summary">
        <div class="profile-summary__card">
          <div class="profile-summary__label">닉네임</div>
          <div class="profile-summary__value">${App.util.escapeHtml(user.nickname)}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">아이디</div>
          <div class="profile-summary__value">${App.util.escapeHtml(user.id)}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">최근 접속</div>
          <div class="profile-summary__value">${user.lastLoginAt ? App.util.formatDate(user.lastLoginAt) : "-"}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">작성 글 수</div>
          <div class="profile-summary__value">${posts.length}</div>
        </div>
        <div class="profile-summary__card">
          <div class="profile-summary__label">작성 댓글 수</div>
          <div class="profile-summary__value">${commentList.length}</div>
        </div>
      </div>
      <div class="public-profile__tabs">
        <button class="btn ${safeTab === "posts" ? "primary" : ""}" data-tab="posts">작성 글</button>
        <button class="btn ${safeTab === "comments" ? "primary" : ""}" data-tab="comments">작성 댓글</button>
      </div>
      <div class="public-profile__list">
        ${safeTab === "posts" ? this.renderPosts(user, posts) : this.renderComments(user, commentList)}
      </div>
    `;

    App.util.qsa(".public-profile__tabs [data-tab]", container).forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTab = btn.getAttribute("data-tab");
        App.navigate("user-profile", { userId: user.id, tab: nextTab });
      });
    });

    App.util.qsa("[data-public-post]", container).forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const postId = link.getAttribute("data-public-post");
        const commentId = link.getAttribute("data-public-comment");
        App.navigate("post", { postId, commentId });
      });
    });
  },
  getUserComments(userId) {
    const commentsByPost = App.storage.getComments();
    const result = [];
    Object.values(commentsByPost).forEach((list) => {
      const stack = [...list];
      while (stack.length) {
        const node = stack.pop();
        if (node.writerId === userId) result.push(node);
        if (node.children && node.children.length) stack.push(...node.children);
      }
    });
    return result;
  },
  renderPosts(user, posts) {
    if (!posts.length) {
      return `<div class="profile-view__section">작성한 글이 없습니다.</div>`;
    }
    return `
      <div class="profile-view__list-card">
        <h3>${App.util.escapeHtml(user.nickname)}님이 작성한 글</h3>
        <div class="profile-list__head">
          <span>제목</span>
          <span>좋아요수</span>
          <span>조회수</span>
          <span>작성시간</span>
        </div>
        <ul>
          ${posts.map((p) => `
            <li class="profile-list__row">
              <a href="#" data-public-post="${p.id}" class="profile-list__title">${App.util.escapeHtml(p.title)}</a>
              <span class="profile-list__cell">${p.likes}</span>
              <span class="profile-list__cell">${p.views}</span>
              <span class="profile-list__cell">${App.util.formatDate(p.createdAt)}</span>
            </li>
          `).join("")}
        </ul>
      </div>
    `;
  },
  renderComments(user, comments) {
    if (!comments.length) {
      return `<div class="profile-view__section">작성한 댓글이 없습니다.</div>`;
    }
    return `
      <div class="profile-view__list-card">
        <h3>${App.util.escapeHtml(user.nickname)}님이 작성한 댓글</h3>
        <div class="profile-list__head">
          <span>제목</span>
          <span>작성 댓글</span>
          <span>좋아요 수</span>
          <span>작성시간</span>
        </div>
        <ul>
          ${comments.map((c) => `
            <li class="profile-list__row">
              <a href="#" data-public-post="${c.postId}" data-public-comment="${c.id}" class="profile-list__title">${App.util.escapeHtml(App.profile.getPostTitle(c.postId))}</a>
              <span class="profile-list__cell">${App.util.escapeHtml(c.content)}</span>
              <span class="profile-list__cell">${c.likes}</span>
              <span class="profile-list__cell">${App.util.formatDate(c.createdAt)}</span>
            </li>
          `).join("")}
        </ul>
      </div>
    `;
  }
};
