App.storage = {
  keys: {
    users: "archive_users",
    posts: "archive_posts",
    comments: "archive_comments",
    notifications: "archive_notifications",
    reactions: "archive_reactions",
    views: "archive_views",
    session: "archive_session"
  },
  init() {
    if (!localStorage.getItem(this.keys.users)) this.set(this.keys.users, []);
    if (!localStorage.getItem(this.keys.posts)) this.set(this.keys.posts, []);
    if (!localStorage.getItem(this.keys.comments)) this.set(this.keys.comments, {});
    if (!localStorage.getItem(this.keys.notifications)) this.set(this.keys.notifications, []);
    if (!localStorage.getItem(this.keys.reactions)) this.set(this.keys.reactions, { posts: {}, comments: {} });
    if (!localStorage.getItem(this.keys.views)) this.set(this.keys.views, {});
    this.seedPosts();
  },
  get(key, fallback) {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
  getUsers() {
    return this.get(this.keys.users, []);
  },
  saveUsers(users) {
    this.set(this.keys.users, users);
  },
  getPosts() {
    return this.get(this.keys.posts, []);
  },
  savePosts(posts) {
    this.set(this.keys.posts, posts);
  },
  getComments() {
    return this.get(this.keys.comments, {});
  },
  saveComments(comments) {
    this.set(this.keys.comments, comments);
  },
  getNotifications() {
    return this.get(this.keys.notifications, []);
  },
  saveNotifications(notifications) {
    this.set(this.keys.notifications, notifications);
  },
  getReactions() {
    return this.get(this.keys.reactions, { posts: {}, comments: {} });
  },
  saveReactions(reactions) {
    this.set(this.keys.reactions, reactions);
  },
  getViews() {
    return this.get(this.keys.views, {});
  },
  saveViews(views) {
    this.set(this.keys.views, views);
  },
  getSession() {
    const raw = sessionStorage.getItem(this.keys.session);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  },
  saveSession(session) {
    sessionStorage.setItem(this.keys.session, JSON.stringify(session));
  },
  clearSession() {
    sessionStorage.removeItem(this.keys.session);
  },
  seedPosts() {
    const posts = this.getPosts();
    if (posts.length > 0) return;
    const now = new Date().toISOString();
    const samples = [
      { id: "p1", category: "수다", title: "환영합니다", content: "첫 번째 게시글입니다.", writerId: "system", writerNickname: "system", createdAt: now, updatedAt: now, likes: 0, dislikes: 0, views: 0, images: [] },
      { id: "p2", category: "꿀팁", title: "참고 자료 모음", content: "유용한 자료를 공유합니다.", writerId: "system", writerNickname: "system", createdAt: now, updatedAt: now, likes: 0, dislikes: 0, views: 0, images: [] }
    ];
    this.savePosts(samples);
  }
};
