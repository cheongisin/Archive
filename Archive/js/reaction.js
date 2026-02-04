App.reaction = {
  init() {},
  bind(scope) {
    App.util.qsa("[data-reaction]", scope).forEach((btn) => {
      btn.addEventListener("click", () => {
        const type = btn.getAttribute("data-type");
        const id = btn.getAttribute("data-id");
        const value = btn.getAttribute("data-reaction") === "like" ? 1 : -1;
        this.toggle(type, id, value);
      });
    });
  },
  toggle(type, id, value) {
    const user = App.state.currentUser;
    if (!user) return;

    const reactions = App.storage.getReactions();
    if (!reactions[`${type}s`][id]) reactions[`${type}s`][id] = {};

    const current = reactions[`${type}s`][id][user.id] || 0;
    if (current === value) {
      reactions[`${type}s`][id][user.id] = 0;
    } else {
      reactions[`${type}s`][id][user.id] = value;
    }

    App.storage.saveReactions(reactions);
    this.applyCounts(type, id, current, reactions[`${type}s`][id][user.id]);
  },
  applyCounts(type, id, prevValue, nextValue) {
    if (type === "post") {
      const posts = App.storage.getPosts();
      const post = posts.find((p) => p.id === id);
      if (!post) return;
      if (prevValue === 1) post.likes -= 1;
      if (prevValue === -1) post.dislikes -= 1;
      if (nextValue === 1) post.likes += 1;
      if (nextValue === -1) post.dislikes += 1;
      App.storage.savePosts(posts);
      App.post.open(id);
    } else {
      const comments = App.storage.getComments();
      let updated = false;
      Object.values(comments).forEach((list) => {
        const node = App.comment.findComment(list, id);
        if (node) {
          if (prevValue === 1) node.likes -= 1;
          if (prevValue === -1) node.dislikes -= 1;
          if (nextValue === 1) node.likes += 1;
          if (nextValue === -1) node.dislikes += 1;
          updated = true;
        }
      });
      if (updated) App.storage.saveComments(comments);
      if (App.post.currentId) App.comment.render(App.post.currentId, id);
    }
  }
};
