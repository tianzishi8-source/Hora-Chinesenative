/* 课堂实时同步（Supabase 项目 hora-ketang）。古诗课：大屏建课堂、存分组和放行；学生各走各的，进度、作答、小组答案都写进 live_answers。
 * 只存课堂里的短答案。publishable key 本来就是公开放在网页里的。 */
(function () {
  var URL = "https://agcobztmzindysxzkstf.supabase.co";
  var KEY = "sb_publishable_XYNW1v0wd4wjWAMvYNwQgg_hJIie4CW";
  var sb = null;
  function client() {
    if (!sb && window.supabase) sb = window.supabase.createClient(URL, KEY, { realtime: { params: { eventsPerSecond: 20 } } });
    return sb;
  }
  var S = {
    ok: function () { return !!client(); },
    // 投屏：新建一节课堂
    create: function (lesson, klass) {
      var d = new Date(), pad = function (n) { return ("0" + n).slice(-2); };
      var id = lesson + "-" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()) + "-" + Math.random().toString(36).slice(2, 6);
      return client().from("live_sessions").insert({ id: id, lesson: lesson, klass: klass, step: "wait", state: {} }).then(function (r) { if (r.error) throw r.error; return id; });
    },
    setState: function (id, step, state) {
      return client().from("live_sessions").update({ step: String(step), state: state, updated_at: new Date().toISOString() }).eq("id", id).then(function (r) { if (r.error) console.warn(r.error); });
    },
    answers: function (id) {
      return client().from("live_answers").select("*").eq("session", id).order("id").then(function (r) { return r.data || []; });
    },
    onAnswer: function (id, cb) {
      return client().channel("ans-" + id).on("postgres_changes", { event: "INSERT", schema: "public", table: "live_answers", filter: "session=eq." + id }, function (p) { cb(p.new); }).subscribe();
    },
    // 学生：找这门课最近 3 小时内的课堂
    latest: function (lesson) {
      var since = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
      return client().from("live_sessions").select("*").eq("lesson", lesson).gte("updated_at", since).order("updated_at", { ascending: false }).limit(1).then(function (r) { return (r.data || [])[0] || null; });
    },
    // 学生：找这门课正在上的课堂（老师点了课前阅读／课前准备／开始上课，还没下课）
    latestLive: function (lesson) {
      var since = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
      return client().from("live_sessions").select("*").eq("lesson", lesson).gte("updated_at", since).order("updated_at", { ascending: false }).limit(6).then(function (r) { return (r.data || []).filter(function (x) { return x.state && x.state.live && !x.state.ended; })[0] || null; });
    },
    get: function (id) {
      return client().from("live_sessions").select("*").eq("id", id).limit(1).then(function (r) { return (r.data || [])[0] || null; });
    },
    onSession: function (id, cb) {
      return client().channel("ses-" + id).on("postgres_changes", { event: "UPDATE", schema: "public", table: "live_sessions", filter: "id=eq." + id }, function (p) { cb(p.new); }).subscribe();
    },
    submit: function (id, qid, student, choice, txt) {
      return client().from("live_answers").insert({ session: id, qid: qid, student: student, choice: choice || null, txt: txt ? String(txt).slice(0, 1200) : null }).then(function (r) { if (r.error) throw r.error; });
    }
  };
  window.LIVE_SYNC = S;
})();
