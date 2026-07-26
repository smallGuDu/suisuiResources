/**
 * 穗穗资源网 - 播放页面逻辑
 */

let vodData = null;
let currentParserIndex = 0;
let currentPlayUrl = '';
let currentPlayerMode = 'iframe'; // iframe | hls | direct

// 页面加载时获取视频详情
document.addEventListener('DOMContentLoaded', function() {
    const urlParams = new URLSearchParams(window.location.search);
    const vodId = urlParams.get('id');
    const dataSource = urlParams.get('source') || 'aosikazy';
    
    if (vodId) {
        loadVodDetail(vodId, dataSource);
    } else {
        document.getElementById('videoTitle').textContent = '缺少视频ID';
        document.getElementById('videoMeta').innerHTML = '';
        document.getElementById('videoDesc').innerHTML = '';
        document.getElementById('linksList').innerHTML = '<div class="error-msg">参数错误，请返回首页重新选择</div>';
    }
});

/**
 * 切换播放器模式
 */
function switchPlayerMode(mode, btnElement) {
    currentPlayerMode = mode;
    
    // 更新按钮状态
    document.querySelectorAll('.player-mode-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    if (btnElement) {
        btnElement.classList.add('active');
    }
    
    // 隐藏所有播放器
    const hlsPlayer = document.getElementById('hlsPlayer');
    const iframe = document.getElementById('playerIframe');
    const placeholder = document.getElementById('playerPlaceholder');
    hlsPlayer.style.display = 'none';
    iframe.style.display = 'none';
    placeholder.style.display = 'flex';
    
    // 如果当前有播放URL，根据模式重新播放
    if (currentPlayUrl) {
        if (mode === 'hls') {
            // 尝试用原生视频播放
            const isM3U8 = currentPlayUrl.toLowerCase().includes('.m3u8');
            if (isM3U8) {
                playWithHLS(currentPlayUrl);
            } else {
                // 非m3u8链接，用direct模式
                playDirectUrl(currentPlayUrl);
            }
        } else if (mode === 'direct') {
            playDirectUrl(currentPlayUrl);
        } else {
            // iframe模式
            playWithIframe(currentPlayUrl);
        }
    }
}

/**
 * 直接播放URL（直链模式）
 */
function playDirectUrl(url) {
    const video = document.getElementById('hlsPlayer');
    const iframe = document.getElementById('playerIframe');
    const placeholder = document.getElementById('playerPlaceholder');
    
    iframe.style.display = 'none';
    placeholder.style.display = 'none';
    video.style.display = 'block';
    
    // 清除之前的HLS实例
    if (window.currentHls) {
        window.currentHls.destroy();
        window.currentHls = null;
    }
    
    video.src = url;
    video.play().catch(e => console.log('自动播放失败:', e));
    
    // 显示解析链接
    const parseUrlInput = document.getElementById('parseUrlInput');
    if (parseUrlInput) {
        parseUrlInput.value = url;
    }
    
    // 显示"新窗口"按钮
    const openBtn = document.getElementById('openInNewBtn');
    if (openBtn) {
        openBtn.style.display = 'inline-block';
    }
}

/**
 * 用iframe播放
 */
function playWithIframe(url) {
    const iframe = document.getElementById('playerIframe');
    const video = document.getElementById('hlsPlayer');
    const placeholder = document.getElementById('playerPlaceholder');
    
    video.style.display = 'none';
    placeholder.style.display = 'none';
    iframe.style.display = 'block';
    
    // 通过解析接口播放
    const playUrl = API.getPlayUrl(url, currentParserIndex);
    if (playUrl) {
        iframe.src = playUrl;
    } else {
        iframe.src = url;
    }
    
    // 显示解析链接
    const parseUrlInput = document.getElementById('parseUrlInput');
    if (parseUrlInput) {
        parseUrlInput.value = playUrl || url;
    }
    
    // 显示"新窗口"按钮
    const openBtn = document.getElementById('openInNewBtn');
    if (openBtn) {
        openBtn.style.display = 'inline-block';
    }
}

/**
 * 加载视频详情
 */
async function loadVodDetail(id, source = 'aosikazy') {
    try {
        document.getElementById('videoTitle').textContent = '加载中...';
        const data = await API.getVodDetail(id, source);
        
        if (!data || !data.list || data.list.length === 0) {
            document.getElementById('videoTitle').textContent = '未找到该视频';
            document.getElementById('linksList').innerHTML = '<div class="empty-msg">暂无播放资源</div>';
            return;
        }
        
        vodData = data.list[0];
        renderVodInfo(vodData);
        renderPlayLinks(vodData);
        document.title = `${vodData.vod_name || vodData.name || '未知'} - 穗穗资源网`;
        
    } catch (error) {
        console.error('加载视频详情失败:', error);
        document.getElementById('videoTitle').textContent = '加载失败';
        document.getElementById('linksList').innerHTML = '<div class="error-msg">加载失败，请刷新重试</div>';
    }
}

/**
 * 渲染视频信息
 */
function renderVodInfo(vod) {
    const title = vod.vod_name || vod.name || '未知';
    const actor = vod.vod_actor || vod.actor || '未知';
    const director = vod.vod_director || vod.director || '未知';
    const year = vod.vod_year || vod.year || '';
    const area = vod.vod_area || vod.area || '';
    const lang = vod.vod_lang || vod.lang || '';
    const type = vod.type_name || vod.type || '';
    const desc = vod.vod_content || vod.content || vod.vod_blurb || '暂无简介';
    const score = vod.vod_score || vod.score || '';
    
    document.getElementById('videoTitle').textContent = title;
    
    let metaHtml = '';
    if (type) metaHtml += `<span>${type}</span>`;
    if (year) metaHtml += `<span>${year}</span>`;
    if (area) metaHtml += `<span>${area}</span>`;
    if (lang) metaHtml += `<span>${lang}</span>`;
    if (score) metaHtml += `<span>⭐ ${score}</span>`;
    if (director && director !== '未知') metaHtml += `<span>导演: ${director}</span>`;
    if (actor && actor !== '未知') metaHtml += `<span>主演: ${actor}</span>`;
    
    document.getElementById('videoMeta').innerHTML = metaHtml;
    document.getElementById('videoDesc').innerHTML = `<p>${desc}</p>`;
}

/**
 * 渲染播放线路
 */
function renderPlayLinks(vod) {
    const linksList = document.getElementById('linksList');
    
    // 获取播放数据（多种可能的字段名）
    const playUrl = vod.vod_play_url || vod.play_url || vod.vod_url || '';
    const playFrom = vod.vod_play_from || vod.play_from || '';
    
    if (!playUrl) {
        linksList.innerHTML = '<div class="empty-msg">暂无播放资源</div>';
        return;
    }
    
    // 解析播放链接
    const links = API.parsePlayLinks(playUrl);
    
    if (links.length === 0) {
        linksList.innerHTML = '<div class="empty-msg">暂无播放资源</div>';
        return;
    }
    
    let html = '';
    if (playFrom) {
        html += `<span style="color:#888;font-size:13px;width:100%;margin-bottom:5px;">来源：${playFrom}</span>`;
    }
    
    links.forEach((link, index) => {
        html += `<button class="play-link-btn ${index === 0 ? 'active' : ''}" 
                         onclick="playVideo('${link.url}', this)">
                         ${link.name}
                  </button>`;
    });
    
    linksList.innerHTML = html;
    
    // 自动播放第一集
    if (links.length > 0) {
        playVideo(links[0].url, document.querySelector('.play-link-btn'));
    }
}

/**
 * 播放视频
 */
function playVideo(url, btnElement) {
    if (!url) return;
    
    currentPlayUrl = url;
    
    // 更新按钮状态
    document.querySelectorAll('.play-link-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    if (btnElement) {
        btnElement.classList.add('active');
    }
    
    // 检测是否为m3u8链接
    const isM3U8 = url.toLowerCase().includes('.m3u8');
    
    if (isM3U8) {
        // 使用 HLS 播放器播放 m3u8
        playWithHLS(url);
    } else {
        // 其他链接使用解析接口
        const playUrl = API.getPlayUrl(url, currentParserIndex);
        
        if (!playUrl) {
            document.getElementById('playerPlaceholder').style.display = 'flex';
            document.getElementById('hlsPlayer').style.display = 'none';
            document.getElementById('playerIframe').style.display = 'none';
            document.getElementById('parseUrlInput').value = '';
            return;
        }
        
        // 使用 iframe 播放
        const iframe = document.getElementById('playerIframe');
        iframe.src = playUrl;
        iframe.style.display = 'block';
        document.getElementById('hlsPlayer').style.display = 'none';
        document.getElementById('playerPlaceholder').style.display = 'none';
        
        // 显示解析链接
        const parseUrlInput = document.getElementById('parseUrlInput');
        if (parseUrlInput) {
            parseUrlInput.value = playUrl;
        }
        
        // 显示"新窗口"按钮
        const openBtn = document.getElementById('openInNewBtn');
        if (openBtn) {
            openBtn.style.display = 'inline-block';
        }
    }
}

/**
 * 使用 HLS 播放器播放 m3u8
 */
function playWithHLS(url) {
    const video = document.getElementById('hlsPlayer');
    const iframe = document.getElementById('playerIframe');
    
    // 隐藏其他播放器
    iframe.style.display = 'none';
    document.getElementById('playerPlaceholder').style.display = 'none';
    
    // 显示 HLS 播放器
    video.style.display = 'block';
    
    // 显示解析链接
    const parseUrlInput = document.getElementById('parseUrlInput');
    if (parseUrlInput) {
        parseUrlInput.value = url;
    }
    
    // 显示"新窗口"按钮
    const openBtn = document.getElementById('openInNewBtn');
    if (openBtn) {
        openBtn.style.display = 'inline-block';
    }
    
    // 使用 HLS.js 播放
    if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, function() {
            video.play().catch(e => console.log('自动播放失败:', e));
        });
        
        // 保存 HLS 实例以便后续使用
        window.currentHls = hls;
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Safari 原生支持 HLS
        video.src = url;
        video.addEventListener('loadedmetadata', function() {
            video.play().catch(e => console.log('自动播放失败:', e));
        });
    } else {
        alert('您的浏览器不支持 HLS 播放，请使用其他浏览器');
    }
}

/**
 * 切换解析接口
 */
function changeParser(btn, parserUrl) {
    // 更新按钮状态
    document.querySelectorAll('.parse-btn').forEach(b => {
        b.classList.remove('active');
    });
    btn.classList.add('active');
    
    // 更新解析接口索引
    currentParserIndex = API.parsers.findIndex(p => p.url === parserUrl);
    if (currentParserIndex === -1) currentParserIndex = 0;
    
    // 重新播放当前视频
    if (currentPlayUrl) {
        const playUrl = API.getPlayUrl(currentPlayUrl, currentParserIndex);
        const iframe = document.getElementById('playerIframe');
        iframe.src = playUrl;
        iframe.style.display = 'block';
        document.getElementById('playerPlaceholder').style.display = 'none';
    }
}

/**
 * 跳转到播放页面
 */
function goToPlayer(id) {
    if (id) {
        window.location.href = `player.html?id=${id}`;
    }
}

/**
 * 复制解析链接到剪贴板
 */
function copyParseUrl() {
    const input = document.getElementById('parseUrlInput');
    if (!input || !input.value) {
        alert('暂无解析链接可复制');
        return;
    }
    input.select();
    input.setSelectionRange(0, 99999);
    try {
        document.execCommand('copy');
        const btn = document.querySelector('.copy-btn');
        btn.textContent = '✅ 已复制';
        btn.classList.add('copied');
        setTimeout(() => {
            btn.textContent = '📋 复制';
            btn.classList.remove('copied');
        }, 2000);
    } catch (e) {
        alert('复制失败，请手动复制');
    }
}

/**
 * 在新窗口打开播放
 */
function openInNewWindow() {
    const input = document.getElementById('parseUrlInput');
    if (input && input.value) {
        window.open(input.value, '_blank');
    }
}
