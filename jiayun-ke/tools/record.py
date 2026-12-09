"""课堂版（黄生借书说，沿用小石潭记、麦琪的录音脚本）：把台词录成 mp3，生成 voice/index.js（window.LIVE_VOICE）。
用法：node tools/lines.js > lines.json ; python3 tools/record.py lines.json voice
原脚本说明：
用法（在 ketang 文件夹里）：
    node tools/proj_lines.js yyl-1.js > lines.json
    python3 tools/proj_record.py lines.json voice
需要：pip install edge-tts mutagen ；能连上 Edge 朗读服务（这个服务用 WebSocket，有的网络环境连不上）。
已录过的不重录；台词一改，编号就变，旧录音自动不再使用。
"""
import asyncio, json, os, ssl, sys
import edge_tts, edge_tts.communicate as _C
from mutagen.mp3 import MP3

# 经过有证书的代理时（如 Claude 的工作环境）：用代理的证书和代理地址
CA = os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else None)
if CA:
    for _n in dir(_C):
        if isinstance(getattr(_C, _n), ssl.SSLContext): setattr(_C, _n, ssl.create_default_context(cafile=CA))
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")

# 声音按人物分配（参数取自声音库）
VOICES = {
    "cg":  ("zh-CN-YunxiNeural", "+6%", "-2Hz"),      # 长歌
    "qx":  ("zh-CN-XiaoyiNeural", "+6%", "+12Hz"),    # 清弦
    "hy":  ("zh-CN-XiaoxiaoNeural", "+4%", "+2Hz"),   # 徽音老师
    "teller": ("zh-CN-YunjianNeural", "-8%", "-6Hz"), # 说书人（同麦琪讲故事的人）
    "jy":  ("zh-CN-YunyangNeural", "+4%", "+10Hz"),   # 贾芸：十八岁，清亮、机灵
    "bu":  ("zh-CN-YunyangNeural", "-10%", "-22Hz"),  # 卜世仁：中年掌柜，絮叨（12-09 老师：原来太年轻，换成沉一点的）
    "ni":  ("zh-CN-YunjianNeural", "+12%", "-14Hz"),  # 倪二：醉汉，粗、快
    "fj":  ("zh-CN-XiaoyiNeural", "+8%", "-6Hz"),     # 凤姐：爽利、带锋芒
    "by":  ("zh-CN-YunxiaNeural", "+0%", "+0Hz"),     # 宝玉：少年
    "jl":  ("zh-CN-YunyangNeural", "-4%", "-14Hz"),   # 贾琏：比贾芸沉稳，比舅舅年轻（12-09 老师：原来太轻巧）
    "jm":  ("zh-CN-XiaoxiaoNeural", "+10%", "-10Hz"), # 舅母
    "narr": ("zh-CN-YunjianNeural", "-14%", "-6Hz"),  # 原文朗读（说书人放慢）
}
# 录完统一响度（-14 LUFS，和视频平台差不多响），教室里听得清；页面里还会再加增益和压缩
LOUD = "loudnorm=I=-14:TP=-1.0:LRA=7"

async def rec(item, out):
    path = os.path.join(out, item["hash"] + ".mp3")
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        v, rate, pitch = VOICES[item["who"]]
        for t in range(6):
            try:
                await edge_tts.Communicate(item["text"], v, rate=rate, pitch=pitch, proxy=PROXY).save(path); break
            except Exception as e:
                print("重试", item["hash"], e); await asyncio.sleep(3 + 3 * t)
        try:
            norm(path); return item["hash"], round(MP3(path).info.length, 2)
        except Exception as e:   # 服务偶尔不出声：删掉坏文件，这句先跳过，再跑一次会补录
            print("跳过", item["hash"], e)
            if os.path.exists(path): os.remove(path)
            return item["hash"], None
    return item["hash"], round(MP3(path).info.length, 2)

def norm(path):
    import subprocess
    tmp = path + ".tmp.mp3"
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", LOUD, "-ar", "24000", "-b:a", "64k", tmp])
    if r.returncode == 0 and os.path.getsize(tmp) > 0: os.replace(tmp, path)

async def main():
    lines = json.load(open(sys.argv[1], encoding="utf-8"))
    out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    # 所有课共用一个 voice/index.js：读进旧的，再合并（不会把别的课的录音冲掉）
    idx = {}
    ip = os.path.join(out, "index.js")
    if os.path.exists(ip):
        import re
        m = re.search(r"=\s*(\{.*\})", open(ip, encoding="utf-8").read(), re.S)
        if m: idx = json.loads(m.group(1))
    for i, it in enumerate(lines):
        h, d = await rec(it, out)
        if d is None: continue
        idx[h] = d
        print(f"{i+1}/{len(lines)} {it['who']} {d}s {it['text'][:24]}")
    with open(os.path.join(out, "index.js"), "w", encoding="utf-8") as f:
        f.write("window.LIVE_VOICE = " + json.dumps(idx) + ";\nwindow.LIVE_VOICE_V = \"" + __import__("time").strftime("%m%d%H%M") + "\";\n")

asyncio.run(main())
