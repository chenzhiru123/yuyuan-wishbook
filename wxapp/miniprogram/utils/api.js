function normalizeError(error) {
  if (error && error.code) return error;
  const message =
    (error && error.errMsg) ||
    (error && error.message) ||
    "云端小屋暂时没有回应，请稍后再试";
  const next = new Error(message.includes("cloud.callFunction") ? "云函数还没有部署，请先上传云函数" : message);
  next.code = "NETWORK_ERROR";
  return next;
}

function callFunction(action, payload = {}) {
  return new Promise((resolve, reject) => {
    wx.cloud
      .callFunction({
        name: "wishbook",
        data: { action, payload },
      })
      .then((response) => {
        const result = response && response.result;
        if (!result) {
          const error = new Error("云端没有返回数据");
          error.code = "EMPTY_RESPONSE";
          reject(error);
          return;
        }
        if (!result.ok) {
          const error = new Error(result.message || "小屋暂时有点忙");
          error.code = result.code || "INTERNAL_ERROR";
          reject(error);
          return;
        }
        resolve(result.data);
      })
      .catch((error) => reject(normalizeError(error)));
  });
}

function bootstrap() {
  return callFunction("bootstrap");
}

function bindMember(memberId) {
  return callFunction("bind", { memberId });
}

function getState() {
  return callFunction("getState").then((data) => data.state);
}

function run(action, payload = {}) {
  return callFunction(action, payload).then((data) => ({
    state: data.state,
    notice: data.notice || "",
    extra: data.extra || null,
  }));
}

function completeTask(taskId) {
  return run("completeTask", { taskId });
}

function undoCompletion(completionId) {
  return run("undoCompletion", { completionId });
}

function createTask(payload) {
  return run("createTask", payload);
}

function updateTask(payload) {
  return run("updateTask", payload);
}

function archiveTask(taskId) {
  return run("archiveTask", { taskId });
}

function restoreTask(taskId) {
  return run("restoreTask", { taskId });
}

function deleteTask(taskId) {
  return run("deleteTask", { taskId });
}

function combine() {
  return run("combine");
}

function createWish(content) {
  return run("createWish", { content });
}

function fulfillWish(wishId, note) {
  return run("fulfillWish", { wishId, note });
}

function withdrawWish(wishId) {
  return run("withdrawWish", { wishId });
}

function updateSettings(payload) {
  return run("updateSettings", payload);
}

function resetTrial() {
  return run("resetTrial", { confirm: "RESET" });
}

function toastError(error) {
  wx.showToast({
    title: (error && error.message) || "小屋暂时有点忙",
    icon: "none",
    duration: 2600,
  });
}

module.exports = {
  bootstrap,
  bindMember,
  getState,
  run,
  completeTask,
  undoCompletion,
  createTask,
  updateTask,
  archiveTask,
  restoreTask,
  deleteTask,
  combine,
  createWish,
  fulfillWish,
  withdrawWish,
  updateSettings,
  resetTrial,
  toastError,
};
