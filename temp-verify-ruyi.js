const fs = require('fs');
const vm = require('vm');
const path = require('path');
const code = fs.readFileSync(path.join(process.cwd(), 'js', 'api.js'), 'utf8');
const context = {
  console,
  fetch: async (url) => ({
    ok: true,
    text: async () => {
      if (url.includes('/index.php/vod/search/')) {
        return `<ul class="videoContent"><li><a class="videoName" href="/index.php/vod/detail/id/123.html">测试影片</a><span class="region">大陆</span><span class="category">电影</span><span class="time1">2024</span></li></ul><div>共1条数据</div><div>当前1/1页</div>`;
      }
      return `<p>片名：测试影片</p><p>类型：电影</p><p>年代：2024</p><p>演员：测试演员</p><p>地区：大陆</p><p>语言：中文</p><p>导演：测试导演</p><div class="vod_content">这是一个简介</div><div class="playlist"><input value="第1集$https://example.com/a.m3u8" /></div>`;
    }
  }),
  window: {},
  document: {},
  setTimeout,
  clearTimeout,
};
context.global = context;
vm.createContext(context);
vm.runInContext(code, context);
(async () => {
  try {
    const search = await context.API.searchVod('测试', 1, 'ruyi');
    const detail = await context.API.getVodDetail('123', 'ruyi');
    console.log(JSON.stringify({ search, detail }, null, 2));
  } catch (err) {
    console.error(err && err.stack || err);
    process.exitCode = 1;
  }
})();
