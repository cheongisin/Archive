const App = {
  state: {
    currentUser: null,
    route: "login",
    adminRoute: "admin-approval",
    publicProfile: {
      userId: null,
      tab: "posts"
    },
    board: {
      page: 1,
      pageSize: 15,
      category: "전체",
      searchType: "title",
      keyword: "",
      sort: "latest"
    }
  },
  views: {
    login: "view-login",
    signup: "view-signup",
    board: "view-board",
    post: "view-post",
    profile: "view-profile",
    "user-profile": "view-user-profile",
    notifications: "view-notifications",
    admin: "view-admin",
    notice: "view-board"
  },
  constants: {
    ADMIN_CODE_HASH: 335894552,
    SUBADMIN_CODE_HASH: 958999470,
    HASH_MOD: 1000000007,
    HASH_BASE: 131
  }
};

App.util = {
  qs(selector, scope = document) {
    return scope.querySelector(selector);
  },
  qsa(selector, scope = document) {
    return Array.from(scope.querySelectorAll(selector));
  },
  setText(el, text) {
    if (el) el.textContent = text;
  },
  formatDate(iso) {
    const date = new Date(iso);
    const pad = (v) => String(v).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  },
  escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },
  hashText(text) {
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * App.constants.HASH_BASE + text.charCodeAt(i)) % App.constants.HASH_MOD;
    }
    return hash;
  },
  isAdminCodeValid(input) {
    return App.util.hashText(input) === App.constants.ADMIN_CODE_HASH;
  },
  isSubadminCodeValid(input) {
    return App.util.hashText(input) === App.constants.SUBADMIN_CODE_HASH;
  },
  paginate(items, page, pageSize) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return {
      items: items.slice(start, start + pageSize),
      page: safePage,
      totalPages,
      total
    };
  }
};

App.router = {
  show(route) {
    const viewId = App.views[route] || App.views.board;
    App.util.qsa(".view").forEach((view) => view.classList.remove("active"));
    const activeView = App.util.qs(`#${viewId}`);
    if (activeView) activeView.classList.add("active");
    App.state.route = route;
    App.ui.updateHeader(route);
  },
  init() {
    window.addEventListener("hashchange", () => this.syncFromHash());
    this.syncFromHash();
  },
  buildHash(route, payload = {}) {
    if (route === "post" && payload.postId) {
      const comment = payload.commentId ? `?comment=${payload.commentId}` : "";
      return `#post/${payload.postId}${comment}`;
    }
    if (route.startsWith("admin")) {
      const map = {
        "admin-approval": "approval",
        "admin-users": "users",
        "admin-backup": "backup"
      };
      return `#admin/${map[route] || "approval"}`;
    }
    if (route === "user-profile" && payload.userId) {
      const tab = payload.tab ? `?tab=${payload.tab}` : "";
      return `#user/${payload.userId}${tab}`;
    }
    return `#${route}`;
  },
  updateHash(route, payload) {
    const nextHash = this.buildHash(route, payload);
    if (location.hash !== nextHash) location.hash = nextHash;
  },
  parseHash() {
    const raw = location.hash.replace(/^#/, "");
    if (!raw) return { route: App.state.currentUser ? "board" : "login", payload: {} };
    const [path, query] = raw.split("?");
    if (path.startsWith("post/")) {
      const postId = path.split("/")[1];
      const params = new URLSearchParams(query || "");
      const commentId = params.get("comment") || null;
      return { route: "post", payload: { postId, commentId } };
    }
    if (path.startsWith("admin/")) {
      const sub = path.split("/")[1];
      const map = {
        approval: "admin-approval",
        users: "admin-users",
        backup: "admin-backup"
      };
      return { route: map[sub] || "admin-approval", payload: {} };
    }
    if (path.startsWith("user/")) {
      const userId = path.split("/")[1];
      const params = new URLSearchParams(query || "");
      const tab = params.get("tab") || "posts";
      return { route: "user-profile", payload: { userId, tab } };
    }
    const allowed = ["login", "signup", "board", "notice", "notifications", "profile"];
    return { route: allowed.includes(path) ? path : "board", payload: {} };
  },
  syncFromHash() {
    const { route, payload } = this.parseHash();
    App.navigate(route, payload, { fromHash: true });
  }
};

App.ui = {
  updateHeader(route) {
    const map = {
      login: "로그인",
      signup: "회원가입",
      board: "게시판",
      notice: "공지사항",
      post: "게시글",
      profile: "프로필",
      "user-profile": "사용자 프로필",
      notifications: "알림",
      admin: "관리자"
    };
    App.util.setText(App.util.qs("#viewTitle"), map[route] || "게시판");
    App.util.setText(App.util.qs("#breadcrumb"), `Home / ${map[route] || "게시판"}`);
  },
  updateSidebar(user) {
    App.util.setText(App.util.qs("#sidebarNickname"), user ? user.nickname : "Guest");
    const lastLogin = App.util.qs("#sidebarLastLogin");
    if (lastLogin) {
      App.util.setText(lastLogin, user && user.lastLoginAt ? `최근 접속: ${App.util.formatDate(user.lastLoginAt)}` : "최근 접속: -");
    }
    const avatar = App.util.qs("#sidebarAvatar");
    if (avatar) {
      avatar.style.backgroundImage = user && user.profileImage ? `url(${user.profileImage})` : "";
    }
    const canAdmin = user && (user.role === "admin" || user.role === "subadmin");
    const adminMenu = App.util.qs("#menu-admin");
    if (adminMenu) adminMenu.classList.toggle("hidden", !canAdmin);
    const adminToggle = App.util.qs("[data-toggle='menu-admin']");
    if (adminToggle) adminToggle.classList.toggle("hidden", !canAdmin);

    const boardToggle = App.util.qs("[data-toggle='menu-board']");
    const boardMenu = App.util.qs("#menu-board");
    if (boardToggle && boardMenu) {
      boardMenu.classList.remove("collapsed");
      boardToggle.classList.add("open");
    }
  },
  setActiveMenu(route) {
    App.util.qsa(".menu__item").forEach((btn) => btn.classList.remove("active"));
    const active = App.util.qs(`.menu__item[data-route='${route}']`);
    if (active) active.classList.add("active");
  },
  hideProfileTabs() {
    const tabs = ["#boardProfileTab", "#postProfileTab", "#commentProfileTab"];
    tabs.forEach((selector) => {
      const tab = App.util.qs(selector);
      if (tab) tab.classList.add("hidden");
    });
  }
};

App.activity = {
  timerId: null,
  start() {
    this.stop();
    if (!App.state.currentUser) return;
    const updateNow = () => {
      const now = new Date().toISOString();
      const users = App.storage.getUsers();
      const user = users.find((u) => u.id === App.state.currentUser.id);
      if (!user) return;
      user.lastLoginAt = now;
      App.storage.saveUsers(users);
      App.state.currentUser = user;
      App.storage.saveSession(user);
      App.ui.updateSidebar(user);
    };
    updateNow();
    this.timerId = setInterval(updateNow, 1000);
  },
  stop() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = null;
  }
};

App.init = () => {
  App.storage.init();
  App.auth.init();
  App.profile.init();
  App.board.init();
  App.post.init();
  App.comment.init();
  App.reaction.init();
  App.notification.init();
  App.admin.init();
  App.backup.init();

  App.util.qsa("[data-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle");
      const target = App.util.qs(`#${targetId}`);
      if (!target) return;
      if (target.classList.contains("menu__items")) {
        target.classList.toggle("collapsed");
        btn.classList.toggle("open", !target.classList.contains("collapsed"));
      } else {
        target.classList.toggle("hidden");
      }
    });
  });

  App.util.qsa(".menu__item[data-route]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const route = btn.getAttribute("data-route");
      App.navigate(route);
    });
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const keepOpen = target.closest(".board__writer, .writer-link, .board-profile-tab, .post-profile-tab");
    if (!keepOpen) App.ui.hideProfileTabs();
  });

  const logoutBtn = App.util.qs("#logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", App.auth.logout);

  const session = App.storage.getSession();
  if (session) {
    App.state.currentUser = session;
    App.ui.updateSidebar(session);
    App.activity.start();
  } else {
    App.ui.updateSidebar(null);
  }

  App.router.init();

  window.addEventListener("storage", (event) => {
    if (!event.key || !event.key.startsWith("archive_")) return;
    const sessionNow = App.storage.getSession();
    if (sessionNow) {
      const users = App.storage.getUsers();
      const fresh = users.find((u) => u.id === sessionNow.id);
      if (fresh && fresh.active) {
        App.state.currentUser = fresh;
        App.storage.saveSession(fresh);
        App.ui.updateSidebar(fresh);
      } else {
        App.auth.logout();
        return;
      }
    }

    if (App.state.route === "board" || App.state.route === "notice") App.board.render();
    if (App.state.route === "post" && App.post.currentId) App.post.open(App.post.currentId);
    if (App.state.route === "notifications") App.notification.render();
    if (App.state.route === "profile") App.profile.render();
    if (App.state.route === "user-profile" && App.state.publicProfile.userId) {
      App.publicProfile.render(App.state.publicProfile.userId, App.state.publicProfile.tab);
    }
    if (App.state.route === "admin") App.admin.render(App.state.adminRoute || "admin-approval");
  });
};

App.navigate = (route, payload = {}, options = {}) => {
  if (route !== "login" && route !== "signup" && !App.state.currentUser) {
    App.router.show("login");
    App.ui.setActiveMenu("login");
    if (!options.fromHash) App.router.updateHash("login");
    return;
  }

  const canAdmin = App.state.currentUser && (App.state.currentUser.role === "admin" || App.state.currentUser.role === "subadmin");
  if (route.startsWith("admin") && !canAdmin) {
    App.router.show("board");
    App.ui.setActiveMenu("board");
    if (!options.fromHash) App.router.updateHash("board");
    return;
  }

  if (route.startsWith("admin")) {
    App.router.show("admin");
    App.state.adminRoute = route;
    App.admin.render(route);
  } else if (route === "signup") {
    App.router.show("signup");
  } else if (route === "notifications") {
    App.router.show("notifications");
    App.notification.render();
  } else if (route === "profile") {
    App.router.show("profile");
    App.profile.render();
  } else if (route === "user-profile") {
    if (!payload.userId) {
      App.navigate("board");
      return;
    }
    App.router.show("user-profile");
    App.state.publicProfile = {
      userId: payload.userId,
      tab: payload.tab || "posts"
    };
    App.publicProfile.render(payload.userId, payload.tab || "posts");
  } else if (route === "post") {
    App.post.open(payload.postId, payload.commentId, { fromHash: options.fromHash });
  } else {
    App.router.show(route);
    if (route === "notice") {
      App.state.board.category = "공지";
      App.util.qs("#filterCategory").value = "공지";
    } else if (route === "board") {
      App.state.board.category = "전체";
      App.util.qs("#filterCategory").value = "전체";
    }
    App.board.render();
  }

  App.ui.setActiveMenu(route);
  if (!options.fromHash && route !== "post") App.router.updateHash(route, payload);
};

document.addEventListener("DOMContentLoaded", () => App.init());
