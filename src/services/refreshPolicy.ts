/**
 * 分阶段自动刷新策略：越接近起飞/飞行中刷得越勤，远离航班时省额度。
 *
 * aviationstack 免费版每月 100 次，固定 15 分钟间隔一班航班就能耗掉几十次。
 * 分阶段后一班典型航班（App 全程开着）的自动请求约为：
 * 起飞前 6–2 小时每小时 1 次（约 4 次）+ 起飞前 2 小时每 30 分钟（约 4 次）
 * + 飞行中每 15 分钟 + 落地确认 1 次。
 */

const HOUR = 3600000;

/**
 * 返回当前阶段的自动刷新间隔（分钟）：
 * - null：当前不自动刷新（窗口外 / 用户关闭）
 * - 0：立即刷新（已过到达时间、快照还取于到达之前，确认终局状态）
 * - >0：距上次快照至少间隔这么多分钟才刷新
 *
 * userMin 是用户设置的最短间隔下限：0 表示关闭自动刷新；
 * 分阶段间隔不会比 userMin 更勤（选 30/60 分钟即更省额度）。
 */
export function stagedRefreshIntervalMin(
  nowMs: number,
  depMs: number,
  arrMs: number,
  fetchedAtMs: number,
  userMin: number,
): number | null {
  if (userMin <= 0) return null;
  // 窗口：起飞前 6 小时到落地后 2 小时
  if (nowMs < depMs - 6 * HOUR) return null;
  if (nowMs > arrMs + 2 * HOUR) return null;

  let stageMin: number;
  if (nowMs < depMs - 2 * HOUR) {
    stageMin = 60;
  } else if (nowMs < depMs) {
    stageMin = 30;
  } else if (nowMs <= arrMs) {
    stageMin = 15;
  } else if (fetchedAtMs < arrMs) {
    // 已过到达时间但还没确认过终局状态：立即补查一次
    return 0;
  } else {
    // 到达后已确认过（或延误仍在飞）：低频跟进到窗口结束
    stageMin = 30;
  }
  return Math.max(stageMin, userMin);
}
