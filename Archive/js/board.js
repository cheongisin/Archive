App.board = {
  categories: ["전체", "수다", "질문", "꿀팁", "갤러리", "공지"],
  init() {
    const filter = App.util.qs("#filterCategory");
    filter.innerHTML = this.categories.map((c) => `<option value="${c}">${c}</option>`).join("");

    App.util.qs("#filterCategory").addEventListener("change", (e) => {
      App.state.board.category = e.target.value;
      App.state.board.page = 1;
      this.render();
    });
    App.util.qs("#searchType").addEventListener("change", (e) => {
      App.state.board.searchType = e.target.value;
      App.state.board.page = 1;
      this.render();
    });
    App.util.qs("#searchKeyword").addEventListener("input", (e) => {
      App.state.board.keyword = e.target.value.trim();
      App.state.board.page = 1;
      this.render();
    });
    App.util.qs("#sortType").addEventListener("change", (e) => {
      App.state.board.sort = e.target.value;
      App.state.board.page = 1;
      this.render();
    });
    App.util.qs("#pageSize").addEventListener("change", (e) => {
      App.state.board.pageSize = Number(e.target.value);
      App.state.board.page = 1;
      this.render();
    });

    App.util.qs("#createPostBtn").addEventListener("click", () => {
      App.navigate("post", { postId: "new" });
    });

    App.util.qs("#prevPage").addEventListener("click", () => {
      App.state.board.page -= 1;
      this.render();
    });
    App.util.qs("#nextPage").addEventListener("click", () => {
      App.state.board.page += 1;
      this.render();
    });
  },
  render() {
    const posts = App.storage.getPosts();
    const views = App.storage.getViews();
    const userId = App.state.currentUser?.id;
    const userViews = userId ? (views[userId] || {}) : {};
    const commentsByPost = App.storage.getComments();
    const noticePosts = posts.filter((p) => p.category === "공지").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const pinnedNotice = (App.state.route === "board" && App.state.board.category === "전체") ? noticePosts[0] : null;
    let filtered = this.applyFilters(posts);
    if (pinnedNotice) filtered = filtered.filter((p) => p.id !== pinnedNotice.id);
    const { items, page, totalPages } = App.util.paginate(filtered, App.state.board.page, App.state.board.pageSize);
    App.state.board.page = page;
    const startIndex = (page - 1) * App.state.board.pageSize;

    const tbody = App.util.qs("#boardList");
    const pinnedRow = pinnedNotice
      ? (() => {
          const writerLabel = App.util.escapeHtml(App.admin.formatWriter(pinnedNotice.writerNickname, pinnedNotice.writerId));
          const commentCount = this.countComments(commentsByPost[pinnedNotice.id] || []);
          return `<tr class="board__row--notice" data-post="${pinnedNotice.id}">
            <td class="board__num">
              <span class="board__num-text board__num-text--notice">공지사항</span>
            </td>
            <td>${pinnedNotice.category}</td>
            <td class="title">${App.util.escapeHtml(pinnedNotice.title)}</td>
            <td><button class="board__writer" type="button" data-user="${pinnedNotice.writerId}">${writerLabel}</button></td>
            <td>${App.util.formatDate(pinnedNotice.createdAt)}</td>
            <td>${pinnedNotice.likes}</td>
            <td>${commentCount}</td>
            <td>${pinnedNotice.views}</td>
          </tr>`;
        })()
      : "";

    const rows = items
      .map((post, idx) => {
        const writerLabel = App.util.escapeHtml(App.admin.formatWriter(post.writerNickname, post.writerId));
        const isUnread = userId && !userViews[post.id];
        const commentCount = this.countComments(commentsByPost[post.id] || []);
        return `<tr data-post="${post.id}">
          <td class="board__num">
            ${isUnread ? "<span class=\"badge-new\">NEW!</span>" : ""}
            <span class="board__num-text">${filtered.length - (startIndex + idx)}</span>
          </td>
          <td>${post.category}</td>
          <td class="title">${App.util.escapeHtml(post.title)}</td>
          <td><button class="board__writer" type="button" data-user="${post.writerId}">${writerLabel}</button></td>
          <td>${App.util.formatDate(post.createdAt)}</td>
          <td>${post.likes}</td>
          <td>${commentCount}</td>
          <td>${post.views}</td>
        </tr>`;
      })
      .join("");

    tbody.innerHTML = `${pinnedRow}${rows}`;

    const createBtn = App.util.qs("#createPostBtn");
    if (createBtn) {
      const canNoticeWrite = App.state.currentUser && (App.state.currentUser.role === "admin" || App.state.currentUser.role === "subadmin");
      const hide = App.state.route === "notice" && !canNoticeWrite;
      createBtn.classList.toggle("hidden", hide);
    }

    App.util.qsa("#boardList tr").forEach((row) => {
      row.addEventListener("click", () => {
        const postId = row.getAttribute("data-post");
        App.navigate("post", { postId });
      });
    });

    const profileTab = App.util.qs("#boardProfileTab");
    App.util.qsa(".board__writer").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const userId = btn.getAttribute("data-user");
        if (!profileTab) return;
        profileTab.classList.remove("hidden");
        profileTab.innerHTML = `
          <span>프로필 보기</span>
          <button class="btn" id="openBoardUserProfile" type="button">열기</button>
        `;
        const openBtn = App.util.qs("#openBoardUserProfile", profileTab);
        if (openBtn) openBtn.addEventListener("click", () => {
          App.navigate("user-profile", { userId, tab: "posts" });
        });
      });
    });

    this.renderPagination(totalPages);
  },
  applyFilters(posts) {
    const { category, searchType, keyword, sort } = App.state.board;
    let list = [...posts];

    if (category !== "전체") {
      list = list.filter((p) => p.category === category);
    }

    if (keyword) {
      const lower = keyword.toLowerCase();
      if (searchType === "title") {
        list = list.filter((p) => p.title.toLowerCase().includes(lower));
      } else {
        list = list.filter((p) => p.writerNickname.toLowerCase().includes(lower));
      }
    }

    if (sort === "category") {
      list.sort((a, b) => a.category.localeCompare(b.category) || new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sort === "latest") {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sort === "views") {
      list.sort((a, b) => b.views - a.views);
    } else if (sort === "likes") {
      list.sort((a, b) => b.likes - a.likes);
    }

    return list;
  },
  renderPagination(totalPages) {
    const container = App.util.qs("#pageNumbers");
    container.innerHTML = "";
    for (let i = 1; i <= totalPages; i += 1) {
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = i;
      if (i === App.state.board.page) btn.classList.add("primary");
      btn.addEventListener("click", () => {
        App.state.board.page = i;
        this.render();
      });
      container.appendChild(btn);
    }
  },
  countComments(list) {
    let count = 0;
    const stack = [...list];
    while (stack.length) {
      const node = stack.pop();
      count += 1;
      if (node.children && node.children.length) stack.push(...node.children);
    }
    return count;
  }
};
