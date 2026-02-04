App.notification = {
  init() {},
  add(userId, message, postId, commentId) {
    const notifications = App.storage.getNotifications();
    notifications.unshift({
      id: `n${Date.now()}`,
      userId,
      message,
      postId,
      commentId,
      read: false,
      createdAt: new Date().toISOString()
    });
    App.storage.saveNotifications(notifications);
  },
  render() {
    const user = App.state.currentUser;
    if (!user) return;

    const list = App.storage.getNotifications().filter((n) => n.userId === user.id && !n.read);
    const container = App.util.qs("#notificationList");
    container.innerHTML = list.length
      ? list
          .map((n, index) => `
            <li class="unread" data-notification="${n.id}">
              <div class="notification__index">${index + 1}</div>
              <div class="notification__content">
                <div>${App.util.escapeHtml(n.message)}</div>
                <div class="notification__meta">${App.util.formatDate(n.createdAt)}</div>
              </div>
            </li>
          `)
          .join("")
      : "읽지 않은 알림이 없습니다.";

    App.util.qsa("#notificationList li").forEach((item) => {
      item.addEventListener("click", () => {
        const id = item.getAttribute("data-notification");
        this.open(id);
      });
    });
  },
  open(notificationId) {
    const notifications = App.storage.getNotifications();
    const target = notifications.find((n) => n.id === notificationId);
    if (!target) return;
    const next = notifications.filter((n) => n.id !== notificationId);
    App.storage.saveNotifications(next);
    App.navigate("post", { postId: target.postId, commentId: target.commentId });
  }
};
