const assert = require("node:assert/strict");
const test = require("node:test");
const core = require("../cloudfunctions/wishbook/lib/core");

function fresh() {
  return core.createInitialState();
}

test("initial state has two empty identity seats and the requested seed promises", () => {
  const data = fresh();
  assert.equal(data.members.length, 2);
  assert.equal(data.members.every((member) => member.openid === null), true);
  assert.equal(data.tasks.length, 5);
  assert.equal(data.settings.fragmentsPerCard, 10);
});

test("first and second users bind to fixed identities, third user is locked out by the wrapper logic", () => {
  const data = fresh();
  const first = core.bindMember(data, "openid-a", "zhiru");
  assert.equal(first.id, "zhiru");
  assert.equal(core.findMemberByOpenid(data, "openid-a").name, "小予");
  const second = core.bindMember(data, "openid-b", "shihan");
  assert.equal(second.id, "shihan");
  assert.equal(core.findMemberByOpenid(data, "openid-b").name, "小愿");
  assert.equal(core.findMemberByOpenid(data, "openid-c"), null);
  assert.throws(() => core.bindMember(data, "openid-c", "zhiru"), /已经绑定|已经被绑定/);
});

test("completing tasks credits the task owner and rejects duplicates", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.bindMember(data, "openid-b", "shihan");
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-training" });
  assert.equal(core.sumWallet(data, "zhiru").fragments, 1);
  assert.throws(
    () => core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-training" }),
    /已经盖过章/,
  );
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-letter" });
  assert.equal(core.sumWallet(data, "zhiru").cards, 1);
});

test("wishes spend and refund cards, and only the recipient can fulfill", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.bindMember(data, "openid-b", "shihan");
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-letter" });
  const wishResult = core.applyAction(data, "zhiru", "createWish", {
    content: "一起去看海",
  });
  assert.equal(wishResult.message, "愿望已经寄出");
  const wish = data.wishes[0];
  assert.equal(data.ledger.filter((entry) => entry.type === "wish_spend").length, 1);
  assert.equal(core.sumWallet(data, "zhiru").cards, 0);
  assert.throws(() => core.applyAction(data, "zhiru", "fulfillWish", { wishId: wish.id }), /不是许给你/);
  core.applyAction(data, "shihan", "fulfillWish", { wishId: wish.id, note: "走呀" });
  assert.equal(wish.status, "fulfilled");
  assert.equal(wish.fulfillNote, "走呀");
});

test("fragments combine using the configured threshold", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.applyAction(data, "zhiru", "updateSettings", { fragmentsPerCard: 2 });
  data.ledger.push({
    id: "seed-fragments",
    memberId: "zhiru",
    type: "task_reward",
    actorId: "zhiru",
    createdAt: new Date().toISOString(),
    cardDelta: 0,
    fragmentDelta: 2,
  });
  core.applyAction(data, "zhiru", "combine");
  assert.equal(core.sumWallet(data, "zhiru").cards, 1);
  assert.equal(core.sumWallet(data, "zhiru").fragments, 0);
});

test("state view gives each identity their own wallet and shared wishes", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.bindMember(data, "openid-b", "shihan");
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-letter" });
  const view = core.buildView(data, "zhiru");
  assert.equal(view.me.id, "zhiru");
  assert.equal(view.me.shortName, "小予");
  assert.equal(view.partner.shortName, "小愿");
  assert.equal(view.partner.id, "shihan");
  assert.equal(view.wallets.me.cards, 1);
  assert.equal(view.tasks.find((task) => task.id === "seed-letter").completed, true);
  assert.equal(view.couple.fragmentsPerCard, 10);
  assert.ok(Array.isArray(view.heatmap));
  assert.equal(view.heatmap.length, 35);
});

test("cadence cannot change while the current promise is completed", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-letter" });
  assert.throws(
    () => core.applyAction(data, "zhiru", "updateTask", { taskId: "seed-letter", cadence: "daily" }),
    /本期已经完成/,
  );
});


test("reset restores the new seed promises and clears test balances while preserving identity binding", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.bindMember(data, "openid-b", "shihan");
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-letter" });
  core.applyAction(data, "zhiru", "createWish", { content: "测试愿望" });
  assert.ok(data.completions.length > 0);
  assert.ok(data.ledger.length > 0);
  assert.ok(data.wishes.length > 0);

  core.applyAction(data, "zhiru", "resetTrial", { confirm: "RESET" });
  assert.equal(data.completions.length, 0);
  assert.equal(data.ledger.length, 0);
  assert.equal(data.wishes.length, 0);
  assert.equal(data.tasks.length, 5);
  assert.equal(data.tasks.find((task) => task.id === "seed-training").cadence, "daily");
  assert.equal(data.tasks.find((task) => task.id === "seed-training").title, "做减脂训练（可以是跑步）");
  assert.equal(data.tasks.filter((task) => task.cadence === "once").length, 4);
  assert.equal(data.tasks.find((task) => task.id === "seed-library").title, "带小愿参观图书馆");
  assert.equal(data.tasks.find((task) => task.id === "seed-early").title, "提前一周来见小愿");
  assert.equal(data.tasks.find((task) => task.id === "seed-note").title, "给小予写一张小纸条");
  assert.equal(core.sumWallet(data, "zhiru").cards, 0);
  assert.equal(core.sumWallet(data, "zhiru").fragments, 0);
  assert.equal(core.findMemberByOpenid(data, "openid-a").id, "zhiru");
  assert.equal(core.findMemberByOpenid(data, "openid-b").id, "shihan");
});


test("a promise can be permanently deleted while earned history stays safe", () => {
  const data = fresh();
  core.bindMember(data, "openid-a", "zhiru");
  core.bindMember(data, "openid-b", "shihan");
  core.applyAction(data, "zhiru", "completeTask", { taskId: "seed-letter" });
  assert.equal(core.sumWallet(data, "zhiru").cards, 1);
  assert.equal(data.completions.length, 1);
  core.applyAction(data, "zhiru", "deleteTask", { taskId: "seed-letter" });
  assert.equal(data.tasks.some((task) => task.id === "seed-letter"), false);
  assert.equal(data.completions.length, 1);
  assert.equal(data.ledger.filter((entry) => entry.type === "task_reward").length, 1);
  assert.equal(core.sumWallet(data, "zhiru").cards, 1);
  const view = core.buildView(data, "zhiru");
  assert.equal(view.tasks.some((task) => task.title === "写一封信"), false);
});
