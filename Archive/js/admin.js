App.admin = {
  init() {},
  render(route) {
    const approval = App.util.qs("#adminApproval");
    const users = App.util.qs("#adminUsers");
    const backup = App.util.qs("#adminBackup");
    if (approval) {
      approval.innerHTML = "";
      approval.classList.add("hidden");
    }
    if (users) {
      users.innerHTML = "";
      users.classList.add("hidden");
    }
    if (backup) {
      backup.innerHTML = "";
      backup.classList.add("hidden");
    }

    if (route === "admin-approval") {
      if (approval) approval.classList.remove("hidden");
      this.renderApprovals();
    }
    if (route === "admin-users") {
      if (users) users.classList.remove("hidden");
      this.renderUsers();
    }
    if (route === "admin-backup") {
      if (backup) backup.classList.remove("hidden");
      this.renderBackup();
    }
  },
  renderApprovals() {
    const users = App.storage.getUsers().filter((u) => !u.active && u.role === "user");
    const panel = App.util.qs("#adminApproval");
    panel.innerHTML = `
      <h2>회원가입 승인</h2>
      <div class="admin__list admin__list--table">
        <div class="admin__row admin__row--head admin__row--approval">
          <div class="admin__cell">번호</div>
          <div class="admin__cell">닉네임</div>
          <div class="admin__cell">아이디</div>
          <div class="admin__cell">이름</div>
          <div class="admin__cell">군번</div>
          <div class="admin__cell">관리</div>
        </div>
        ${users.length ? users.map((u, index) => `
          <div class="admin__row admin__row--body admin__row--approval">
            <div class="admin__cell">${index + 1}</div>
            <div class="admin__cell">${u.nickname}</div>
            <div class="admin__cell">${u.id}</div>
            <div class="admin__cell">${u.name}</div>
            <div class="admin__cell">${u.serviceNo || "-"}</div>
            <div class="admin__cell">
              <button class="btn" data-approve="${u.id}">승인</button>
              <button class="btn" data-reject="${u.id}">삭제</button>
            </div>
          </div>
        `).join("") : "대기 중인 회원이 없습니다."}
      </div>
    `;

    App.util.qsa("[data-approve]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const userId = btn.getAttribute("data-approve");
        this.approve(userId, "user");
      });
    });
    App.util.qsa("[data-reject]").forEach((btn) => {
      btn.addEventListener("click", () => this.reject(btn.getAttribute("data-reject")));
    });
  },
  renderUsers() {
    const users = App.storage.getUsers().filter((u) => u.active);
    const panel = App.util.qs("#adminUsers");
    const currentUser = App.state.currentUser;
    const isAdmin = currentUser?.role === "admin";
    panel.innerHTML = `
      <h2>회원목록</h2>
      <div class="admin__list admin__list--table">
        <div class="admin__row admin__row--head">
          <div class="admin__cell">번호</div>
          <div class="admin__cell">닉네임</div>
          <div class="admin__cell">아이디</div>
          <div class="admin__cell">이름</div>
          <div class="admin__cell">군번</div>
          <div class="admin__cell">권한</div>
          <div class="admin__cell">관리</div>
        </div>
        ${users.map((u, index) => `
          <div class="admin__row admin__row--body">
            <div class="admin__cell">${index + 1}</div>
            <div class="admin__cell">${u.nickname}</div>
            <div class="admin__cell">${u.id}</div>
            <div class="admin__cell">${u.name}</div>
            <div class="admin__cell">${u.serviceNo || "-"}</div>
            <div class="admin__cell">
              <span class="admin__role-label">${u.role === "admin" ? "관리자" : (u.role === "subadmin" ? "부관리자" : "사용자")}</span>
            </div>
            <div class="admin__cell">
              ${isAdmin || (currentUser?.role === "subadmin" && u.role !== "admin" && u.id !== currentUser.id) ? `<button class="btn" data-delete="${u.id}">삭제</button>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
    `;

    App.util.qsa("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", () => this.remove(btn.getAttribute("data-delete")));
    });
  },
  renderBackup() {
    const panel = App.util.qs("#adminBackup");
    panel.innerHTML = `
      <h2>백업/복원</h2>
      <div class="admin__backup">
        <div class="admin__backup-section">
          <div class="admin__backup-header">
            <h3>백업</h3>
            <span class="admin__backup-sub" id="lastBackupAt"></span>
            <span class="admin__backup-sub" id="lastRestoreAt"></span>
          </div>
          <button class="btn" id="connectBackupDir">백업 폴더 연결</button>
          <button class="btn primary" id="downloadBackup">백업 생성</button>
          <div class="form-msg" id="backupDirStatus"></div>
          <ul id="backupFileList" class="admin__backup-list"></ul>
          <div class="form-msg" id="restoreMsg"></div>
        </div>
      </div>
    `;

    const connectBtn = App.util.qs("#connectBackupDir");
    if (connectBtn) connectBtn.addEventListener("click", () => App.backup.connectDir());
    const downloadBtn = App.util.qs("#downloadBackup");
    if (downloadBtn) downloadBtn.addEventListener("click", () => App.backup.download());
    App.backup.renderList();
  },
  approve(userId, role = "user") {
    const users = App.storage.getUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    user.active = true;
    user.role = role;
    App.storage.saveUsers(users);
    this.renderApprovals();
  },
  reject(userId) {
    const users = App.storage.getUsers().filter((u) => u.id !== userId);
    App.storage.saveUsers(users);
    this.renderApprovals();
  },
  remove(userId) {
    const users = App.storage.getUsers().filter((u) => u.id !== userId);
    App.storage.saveUsers(users);
    this.renderUsers();
  },
  formatWriter(nickname, userId) {
    const role = App.state.currentUser?.role;
    if (role !== "admin" && role !== "subadmin") return nickname;
    const user = App.storage.getUsers().find((u) => u.id === userId);
    return user ? `${nickname} (${user.name})` : nickname;
  }
};
