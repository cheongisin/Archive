App.comment = {
  init() {},
  openReplies: new Set(),
  render(postId, focusCommentId) {
    const commentsByPost = App.storage.getComments();
    const list = commentsByPost[postId] || [];

    const container = App.util.qs("#commentSection");
    if (!container) return;

    container.innerHTML = `
      <div class="comments">
        <h3>댓글</h3>
        <div id="commentProfileTab" class="post-profile-tab hidden"></div>
        <div class="comment-form">
          <textarea id="newComment" rows="3" placeholder="댓글을 입력하세요"></textarea>
          <button class="btn" id="addCommentBtn" type="button">등록</button>
        </div>
        <div id="commentList">${this.renderTree(list)}</div>
      </div>
    `;

    App.util.qs("#addCommentBtn").addEventListener("click", () => {
      const content = App.util.qs("#newComment").value.trim();
      if (!content) return;
      this.add(postId, content, null);
    });

    App.util.qsa("[data-reply]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        const commentId = btn.getAttribute("data-reply");
        const input = App.util.qs(`#reply-${commentId}`);
        if (!input) return;
        if (this.openReplies.has(commentId)) {
          this.openReplies.delete(commentId);
          input.classList.add("hidden");
        } else {
          this.openReplies.add(commentId);
          input.classList.remove("hidden");
        }
      });
    });

    App.util.qsa("[data-reply-submit]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        const commentId = btn.getAttribute("data-reply-submit");
        const input = App.util.qs(`#reply-input-${commentId}`);
        if (!input) return;
        const content = input.value.trim();
        if (!content) return;
        this.add(postId, content, commentId);
      });
    });

    App.util.qsa(".comment__reply textarea, .comment__reply button").forEach((el) => {
      el.addEventListener("click", (event) => {
        event.stopPropagation();
      });
    });

    const profileTab = App.util.qs("#commentProfileTab");
    App.util.qsa(".writer-link", container).forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const userId = btn.getAttribute("data-user");
        if (!profileTab) return;
        profileTab.classList.remove("hidden");
        profileTab.innerHTML = `
          <span>프로필 보기</span>
          <button class="btn" id="openCommentUserProfile" type="button">열기</button>
        `;
        const openBtn = App.util.qs("#openCommentUserProfile", profileTab);
        if (openBtn) openBtn.addEventListener("click", () => {
          App.navigate("user-profile", { userId, tab: "comments" });
        });
      });
    });

    App.reaction.bind(container);

    if (focusCommentId) {
      const target = App.util.qs(`#comment-${focusCommentId}`);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  },
  renderTree(list) {
    const ordered = [...list].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    return ordered.map((comment) => {
      const writer = App.util.escapeHtml(App.admin.formatWriter(comment.writerNickname, comment.writerId));
      const writerUser = App.storage.getUsers().find((u) => u.id === comment.writerId);
      const writerAvatar = writerUser && writerUser.profileImage ? writerUser.profileImage : "";
      return `
        <div class="comment" id="comment-${comment.id}">
          <div class="comment__meta">
            <span class="comment__meta-avatar" style="${writerAvatar ? `background-image:url('${writerAvatar}')` : ""}"></span>
            <button class="writer-link" type="button" data-user="${comment.writerId}">${writer}</button>
            · ${App.util.formatDate(comment.createdAt)}
          </div>
          <div class="comment__body">${App.util.escapeHtml(comment.content).replace(/\n/g, "<br>")}</div>
          <div class="comment__actions">
            <button class="btn" data-reaction="like" data-type="comment" data-id="${comment.id}">👍 ${comment.likes}</button>
            <button class="btn" data-reaction="dislike" data-type="comment" data-id="${comment.id}">👎 ${comment.dislikes}</button>
            <button class="btn" data-reply="${comment.id}" type="button">답글</button>
          </div>
          <div id="reply-${comment.id}" class="comment__reply ${this.openReplies.has(comment.id) ? "" : "hidden"}">
            <textarea id="reply-input-${comment.id}" rows="2" placeholder="답글 입력"></textarea>
            <button class="btn" data-reply-submit="${comment.id}" type="button">등록</button>
          </div>
          <div class="comment__children">
            ${comment.children && comment.children.length ? this.renderTree(comment.children) : ""}
          </div>
        </div>
      `;
    }).join("");
  },
  add(postId, content, parentId) {
    const user = App.state.currentUser;
    if (!user) return;

    const commentsByPost = App.storage.getComments();
    if (!commentsByPost[postId]) commentsByPost[postId] = [];

    const newComment = {
      id: `c${Date.now()}`,
      postId,
      parentId,
      writerId: user.id,
      writerNickname: user.nickname,
      content,
      createdAt: new Date().toISOString(),
      likes: 0,
      dislikes: 0,
      children: []
    };

    if (!parentId) {
      commentsByPost[postId].push(newComment);
    } else {
      const parent = this.findComment(commentsByPost[postId], parentId);
      if (parent) parent.children.push(newComment);
      this.notifyReply(parent, newComment);
    }

    this.notifyMentions(postId, newComment);

    App.storage.saveComments(commentsByPost);
    this.render(postId, newComment.id);
  },
  findComment(list, commentId) {
    for (const comment of list) {
      if (comment.id === commentId) return comment;
      if (comment.children && comment.children.length) {
        const found = this.findComment(comment.children, commentId);
        if (found) return found;
      }
    }
    return null;
  },
  notifyReply(parent, reply) {
    if (!parent) return;
    if (parent.writerId === reply.writerId) return;
    App.notification.add(parent.writerId, `${reply.writerNickname}님이 @${parent.writerNickname}님의 댓글에 추가 댓글을 달았습니다.`, reply.postId, reply.id);
  },
  notifyMentions(postId, comment) {
    const matches = comment.content.match(/@([\w\-가-힣]+)/g);
    if (!matches) return;
    const users = App.storage.getUsers();
    matches.forEach((tag) => {
      const nickname = tag.replace("@", "");
      const user = users.find((u) => u.nickname === nickname);
      if (!user) return;
      if (user.id === comment.writerId) return;
      App.notification.add(user.id, `${comment.writerNickname}님이 @${nickname}님의 댓글에 추가 댓글을 달았습니다.`, postId, comment.id);
    });
  }
};
