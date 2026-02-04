App.auth = {
  init() {
    const loginBtn = App.util.qs("#loginBtn");
    const signupBtn = App.util.qs("#signupBtn");
    const goSignupBtn = App.util.qs("#goSignupBtn");
    const backToLoginBtn = App.util.qs("#backToLoginBtn");

    if (loginBtn) loginBtn.addEventListener("click", () => this.login());
    if (signupBtn) signupBtn.addEventListener("click", () => this.signup());
    if (goSignupBtn) goSignupBtn.addEventListener("click", () => App.navigate("signup"));
    if (backToLoginBtn) backToLoginBtn.addEventListener("click", () => App.navigate("login"));
  },
  hashPassword(password) {
    return App.util.hashText(`pw:${password}`);
  },
  login() {
    const id = App.util.qs("#loginId").value.trim();
    const pw = App.util.qs("#loginPw").value.trim();
    const msg = App.util.qs("#loginMsg");

    const users = App.storage.getUsers();
    const user = users.find((u) => u.id === id);
    if (!user) {
      App.util.setText(msg, "존재하지 않는 ID입니다.");
      return;
    }
    if (!user.active) {
      App.util.setText(msg, "관리자 승인 대기 중입니다.");
      return;
    }
    if (user.pwHash !== this.hashPassword(pw)) {
      App.util.setText(msg, "비밀번호가 올바르지 않습니다.");
      return;
    }

    user.lastLoginAt = new Date().toISOString();
    App.storage.saveUsers(users);
    App.state.currentUser = user;
    App.storage.saveSession(user);
    App.util.setText(msg, "");
    App.ui.updateSidebar(user);
    App.activity.start();
    App.navigate("board");
  },
  signup() {
    const id = App.util.qs("#signupId").value.trim();
    const pw = App.util.qs("#signupPw").value.trim();
    const nickname = App.util.qs("#signupNick").value.trim();
    const name = App.util.qs("#signupName").value.trim();
    const serviceNo = App.util.qs("#signupService").value.trim();
    const adminCode = App.util.qs("#signupAdminCode").value.trim();
    const msg = App.util.qs("#signupMsg");

    if (id.length < 6 || pw.length < 8 || nickname.length === 0 || name.length < 3 || serviceNo.length === 0) {
      App.util.setText(msg, "입력 조건을 확인해주세요.");
      return;
    }

    const users = App.storage.getUsers();
    if (users.some((u) => u.id === id)) {
      App.util.setText(msg, "이미 존재하는 ID입니다.");
      return;
    }

    const isAdmin = adminCode && App.util.isAdminCodeValid(adminCode);
    const isSubadmin = !isAdmin && adminCode && App.util.isSubadminCodeValid(adminCode);
    const newUser = {
      id,
      pwHash: this.hashPassword(pw),
      nickname,
      name,
      serviceNo,
      role: isAdmin ? "admin" : (isSubadmin ? "subadmin" : "user"),
      active: isAdmin || isSubadmin,
      createdAt: new Date().toISOString(),
      profileImage: "",
      nicknameUpdatedAt: null
    };

    users.push(newUser);
    App.storage.saveUsers(users);

    if (isAdmin) {
      App.util.setText(msg, "관리자 계정이 생성되었습니다. 로그인해주세요.");
    } else if (isSubadmin) {
      App.util.setText(msg, "부관리자 계정이 생성되었습니다. 로그인해주세요.");
    } else {
      App.util.setText(msg, "가입 신청 완료. 관리자 승인 대기 중입니다.");
    }
  },
  logout() {
    App.storage.clearSession();
    App.state.currentUser = null;
    App.ui.updateSidebar(null);
    App.activity.stop();
    App.navigate("login");
  }
};
