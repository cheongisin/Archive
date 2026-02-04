App.backup = {
  dirHandle: null,
  metaKey: "archive_backup_meta",
  lastBackupKey: "archive_last_backup",
  lastRestoreKey: "archive_last_restore",
  dbName: "archive_backup_db",
  dbStore: "handles",
  init() {
    this.restoreDirHandle();
  },
  openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(this.dbStore)) {
          db.createObjectStore(this.dbStore);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  async saveDirHandle(handle) {
    const db = await this.openDb();
    const tx = db.transaction(this.dbStore, "readwrite");
    tx.objectStore(this.dbStore).put(handle, "backupDir");
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
    });
  },
  async restoreDirHandle() {
    if (!window.showDirectoryPicker) return;
    const db = await this.openDb();
    const tx = db.transaction(this.dbStore, "readonly");
    const request = tx.objectStore(this.dbStore).get("backupDir");
    request.onsuccess = async () => {
      const handle = request.result;
      if (!handle) return;
      const permission = await handle.queryPermission({ mode: "readwrite" });
      if (permission === "granted") {
        this.dirHandle = handle;
        await this.renderList();
      }
    };
  },
  async connectDir() {
    const status = App.util.qs("#backupDirStatus");
    if (!window.showDirectoryPicker) {
      App.util.setText(status, "이 브라우저는 폴더 연결을 지원하지 않습니다.");
      return;
    }
    try {
      this.dirHandle = await window.showDirectoryPicker();
      await this.saveDirHandle(this.dirHandle);
      App.util.setText(status, "백업 폴더가 연결되었습니다.");
      await this.renderList();
    } catch (err) {
      App.util.setText(status, "폴더 연결이 취소되었습니다.");
    }
  },
  async download() {
    const payload = {
      users: App.storage.getUsers(),
      posts: App.storage.getPosts(),
      comments: App.storage.getComments(),
      reactions: App.storage.getReactions(),
      views: App.storage.getViews(),
      notifications: App.storage.getNotifications()
    };
    const now = new Date();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const stamp = now.toISOString().replace(/[:]/g, "-").slice(0, 19);
    const fileName = `archive-backup-${stamp}.json`;

    if (this.dirHandle) {
      try {
        const fileHandle = await this.dirHandle.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        const createdAt = now.toISOString();
        this.pushMeta({ name: fileName, size: blob.size, createdAt });
        App.storage.set(this.lastBackupKey, createdAt);
        await this.renderList();
        return;
      } catch (err) {
        // fallback to normal download
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    const createdAt = now.toISOString();
    this.pushMeta({ name: fileName, size: blob.size, createdAt });
    App.storage.set(this.lastBackupKey, createdAt);
    this.renderList();
  },
  upload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (data.users) App.storage.saveUsers(data.users);
        if (data.posts) App.storage.savePosts(data.posts);
        if (data.comments) App.storage.saveComments(data.comments);
        if (data.reactions) App.storage.saveReactions(data.reactions);
        if (data.views) App.storage.saveViews(data.views);
        if (data.notifications) App.storage.saveNotifications(data.notifications);
        const now = new Date().toISOString();
        const msg = App.util.qs("#restoreMsg");
        App.util.setText(msg, "복원이 완료되었습니다.");
        App.storage.set(this.lastRestoreKey, now);
        App.admin.renderBackup();
      } catch (err) {
        alert("JSON 복원 실패");
      }
    };
    reader.readAsText(file);
  },
  pushMeta(entry) {
    const list = App.storage.get(this.metaKey, []);
    list.unshift(entry);
    App.storage.set(this.metaKey, list.slice(0, 50));
  },
  formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  },
  async renderList() {
    const listEl = App.util.qs("#backupFileList");
    const status = App.util.qs("#backupDirStatus");
    const lastBackupEl = App.util.qs("#lastBackupAt");
    const lastRestoreEl = App.util.qs("#lastRestoreAt");
    if (!listEl) return;

    const lastBackup = App.storage.get(this.lastBackupKey, null);
    const lastRestore = App.storage.get(this.lastRestoreKey, null);
    if (lastBackupEl) {
      App.util.setText(lastBackupEl, lastBackup ? `마지막 백업: ${App.util.formatDate(lastBackup)}` : "마지막 백업: 없음");
    }
    if (lastRestoreEl) {
      App.util.setText(lastRestoreEl, lastRestore ? `마지막 복원: ${App.util.formatDate(lastRestore)}` : "마지막 복원: 없음");
    }

    if (this.dirHandle) {
      const items = [];
      for await (const [name, handle] of this.dirHandle.entries()) {
        if (handle.kind === "file" && name.endsWith(".json")) {
          const file = await handle.getFile();
          items.push({ name, size: file.size, createdAt: new Date(file.lastModified).toISOString(), handle });
        }
      }
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      listEl.innerHTML = items.length
        ? items.map((item, index) => `
          <li class="admin__backup-item">
            <div class="admin__backup-index">${items.length - index}</div>
            <div class="admin__backup-info">
              <div>${item.name}</div>
              <div class="admin__backup-meta">${App.util.formatDate(item.createdAt)} · ${this.formatSize(item.size)}</div>
            </div>
            <div class="admin__backup-actions">
              <button class="btn primary" data-restore-file="${item.name}">복원</button>
              <button class="btn" data-delete-file="${item.name}">삭제</button>
            </div>
          </li>
        `).join("")
        : "백업 폴더에 파일이 없습니다.";

      App.util.qsa("[data-restore-file]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const fileName = btn.getAttribute("data-restore-file");
          const fileHandle = await this.dirHandle.getFileHandle(fileName);
          const file = await fileHandle.getFile();
          this.upload(file);
        });
      });

      App.util.qsa("[data-delete-file]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const fileName = btn.getAttribute("data-delete-file");
          await this.dirHandle.removeEntry(fileName);
          await this.renderList();
        });
      });

      App.util.setText(status, "백업 폴더 연결됨");
      return;
    }

    const meta = App.storage.get(this.metaKey, []);
    listEl.innerHTML = meta.length
      ? meta.map((item, index) => `
        <li class="admin__backup-item">
          <div class="admin__backup-index">${meta.length - index}</div>
          <div class="admin__backup-info">
            <div>${item.name}</div>
            <div class="admin__backup-meta">${App.util.formatDate(item.createdAt)} · ${this.formatSize(item.size)}</div>
            <div class="admin__backup-hint">폴더 연결 시 파일 목록을 자동으로 표시합니다.</div>
          </div>
          <div class="admin__backup-actions">
            <button class="btn primary" disabled>복원</button>
            <button class="btn" disabled>삭제</button>
          </div>
        </li>
      `).join("")
      : "백업 기록이 없습니다.";
    App.util.setText(status, "폴더 연결 필요");
  }
};
