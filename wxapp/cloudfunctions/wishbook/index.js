const cloud = require("wx-server-sdk");
const core = require("./lib/core");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const COLLECTION = "wishbook";
const DOC_ID = "main";

let collectionChecked = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNotFound(error) {
  const code = Number(error && (error.errCode || error.code));
  const message = String((error && (error.errMsg || error.message)) || "");
  return (
    code === -502004 ||
    code === -502005 ||
    /not exist|not found|does not exist|不存在/i.test(message)
  );
}

async function ensureCollection() {
  if (collectionChecked) return;
  try {
    await db.collection(COLLECTION).limit(1).get();
  } catch (error) {
    try {
      await db.createCollection(COLLECTION);
    } catch (createError) {
      // If it already exists or the account lacks permission, the following
      // document access will produce the useful error for the caller.
    }
  }
  collectionChecked = true;
}

async function loadData() {
  await ensureCollection();
  try {
    const result = await db.collection(COLLECTION).doc(DOC_ID).get();
    return result.data || null;
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

async function ensureData() {
  let data = await loadData();
  if (data) return data;
  const initial = core.createInitialState();
  try {
    await db.collection(COLLECTION).doc(DOC_ID).set({ data: initial });
  } catch (error) {
    // A missing collection can still be the blocker on a brand new env.
    await ensureCollection();
    await db.collection(COLLECTION).doc(DOC_ID).set({ data: initial });
  }
  data = await loadData();
  return data;
}

async function saveData(previous, draft) {
  const nextVersion = Number(previous.version || 0) + 1;
  draft.version = nextVersion;
  draft.updatedAt = new Date().toISOString();
  const result = await db
    .collection(COLLECTION)
    .where({ _id: DOC_ID, version: Number(previous.version || 0) })
    .update({
      data: {
        version: nextVersion,
        updatedAt: draft.updatedAt,
        settings: draft.settings,
        members: draft.members,
        tasks: draft.tasks,
        completions: draft.completions,
        ledger: draft.ledger,
        wishes: draft.wishes,
      },
    });
  return result && result.stats && result.stats.updated > 0;
}

async function mutateWithRetry(openid, mutate) {
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const data = await ensureData();
      const draft = JSON.parse(JSON.stringify(data));
      const outcome = mutate(draft, data);
      if (outcome && outcome.done) return outcome.value;
      const saved = await saveData(data, draft);
      if (saved) {
        const member = core.findMemberByOpenid(draft, openid);
        return {
          state: core.buildView(draft, member.id),
          notice: outcome && outcome.message ? outcome.message : "",
          extra: outcome && outcome.extra ? outcome.extra : null,
        };
      }
    } catch (error) {
      lastError = error;
      if (error && error.code && error.code !== "CONFLICT") throw error;
    }
    await sleep(80 + Math.random() * 180);
  }
  if (lastError) throw lastError;
  throw new core.AppError("小屋有点忙，请再试一次", "CONFLICT");
}

function chooseInfo(data) {
  return data.members.map((member) => ({
    id: member.id,
    name: member.name,
    shortName: member.name,
    roleLabel: member.roleLabel,
    tone: member.tone,
    emoji: member.emoji,
    isBound: Boolean(member.openid),
  }));
}

function success(data) {
  return { ok: true, data };
}

function failure(error) {
  const code = (error && error.code) || "INTERNAL_ERROR";
  let message = (error && error.message) || "小屋暂时有点忙，请再试一次";
  if (!(error instanceof core.AppError) && isNotFound(error)) {
    message = "还没有找到小屋数据，请先在云开发控制台创建 wishbook 集合";
  }
  return { ok: false, code, message };
}

exports.main = async (event = {}) => {
  try {
    const context = cloud.getWXContext();
    const openid = context.OPENID;
    if (!openid) {
      throw new core.AppError("没有拿到微信身份，请在真机或开发者工具里重试", "NO_OPENID");
    }

    const action = event.action || "bootstrap";
    const payload = event.payload || {};
    let data = await ensureData();

    if (action === "bootstrap") {
      const member = core.findMemberByOpenid(data, openid);
      if (member) {
        return success({ type: "ready", state: core.buildView(data, member.id) });
      }
      const hasSpace = data.members.some((item) => !item.openid);
      if (!hasSpace) {
        return success({ type: "locked", members: chooseInfo(data) });
      }
      return success({ type: "choose", members: chooseInfo(data) });
    }

    if (action === "bind") {
      const existing = core.findMemberByOpenid(data, openid);
      if (existing) {
        return success({ type: "ready", state: core.buildView(data, existing.id) });
      }
      const memberId = payload.memberId;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        data = await ensureData();
        const nowBound = core.findMemberByOpenid(data, openid);
        if (nowBound) {
          return success({ type: "ready", state: core.buildView(data, nowBound.id) });
        }
        const draft = JSON.parse(JSON.stringify(data));
        core.bindMember(draft, openid, memberId);
        const saved = await saveData(data, draft);
        if (saved) {
          const member = core.findMemberByOpenid(draft, openid);
          return success({ type: "ready", state: core.buildView(draft, member.id) });
        }
        await sleep(80 + Math.random() * 180);
      }
      throw new core.AppError("绑定有点拥挤，请再试一次", "CONFLICT");
    }

    const member = core.findMemberByOpenid(data, openid);
    if (!member) {
      throw new core.AppError("请先选择你的身份", "NOT_BOUND");
    }

    if (action === "getState") {
      return success({ type: "ready", state: core.buildView(data, member.id) });
    }

    return success(
      await mutateWithRetry(openid, (draft) => {
        const outcome = core.applyAction(draft, member.id, action, payload);
        return outcome;
      }),
    );
  } catch (error) {
    console.error("wishbook cloud error", error);
    return failure(error);
  }
};
