/**
 * 穗穗资源网 - 播放页面逻辑
 */

let vodData = null;
let currentParserIndex = 0;
let currentPlayUrl = '';
let currentPlayerMode = 'iframe'; // iframe | hls | direct
let plyrPlayer = null;

// 页面加载时获取视频详情
document.addEventListener('DOMContentLoaded', function() {
    const urlParams = new URLSearchParams(window.location.search);
    const vodId = urlParams.get('id');
    const dataSource = urlParams.get('source') || 'aosikazy';

    const hlsBtn = document.querySelector('.player-mode-btn[data-mode="hls"]');
    if (hlsBtn) {
        hlsBtn.classList.add('active');
    }
    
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
    
    if (plyrPlayer) {
        plyrPlayer.destroy();
        plyrPlayer = null;
    }
    
    // 如果当前有播放URL，根据模式重新播放
    if (currentPlayUrl) {
        if (mode === 'hls') {
            playWithPlyr(currentPlayUrl);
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
    playWithPlyr(url);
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
    
    linksList.innerHTML = '';
    if (playFrom) {
        const sourceLabel = document.createElement('span');
        sourceLabel.style.color = '#888';
        sourceLabel.style.fontSize = '13px';
        sourceLabel.style.width = '100%';
        sourceLabel.style.marginBottom = '5px';
        sourceLabel.textContent = `来源：${playFrom}`;
        linksList.appendChild(sourceLabel);
    }
    
    links.forEach((link, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `play-link-btn${index === 0 ? ' active' : ''}`;
        button.textContent = link.name;
        button.dataset.url = link.url;
        button.addEventListener('click', () => playVideo(link.url, button));
        linksList.appendChild(button);
    });
    
    // 自动播放第一集
    if (links.length > 0) {
        const firstButton = linksList.querySelector('.play-link-btn');
        if (firstButton) {
            playVideo(links[0].url, firstButton);
        }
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
    
    if (currentPlayerMode === 'iframe') {
        const playUrl = API.getPlayUrl(url, currentParserIndex);
        
        if (!playUrl) {
            document.getElementById('playerPlaceholder').style.display = 'flex';
            document.getElementById('hlsPlayer').style.display = 'none';
            document.getElementById('playerIframe').style.display = 'none';
            if (document.getElementById('parseUrlInput')) {
                document.getElementById('parseUrlInput').value = '';
            }
            return;
        }
        
        const iframe = document.getElementById('playerIframe');
        iframe.src = playUrl;
        iframe.style.display = 'block';
        document.getElementById('hlsPlayer').style.display = 'none';
        document.getElementById('playerPlaceholder').style.display = 'none';
        
        const parseUrlInput = document.getElementById('parseUrlInput');
        if (parseUrlInput) {
            parseUrlInput.value = playUrl;
        }
        
        const openBtn = document.getElementById('openInNewBtn');
        if (openBtn) {
            openBtn.style.display = 'inline-block';
        }
    } else {
        playWithPlyr(url);
    }
}

/**
 * 使用 Plyr 播放器播放视频
 */
function playWithPlyr(url) {
    const video = document.getElementById('hlsPlayer');
    const iframe = document.getElementById('playerIframe');
    const placeholder = document.getElementById('playerPlaceholder');
    
    iframe.style.display = 'none';
    placeholder.style.display = 'none';
    video.style.display = 'block';
    
    const parseUrlInput = document.getElementById('parseUrlInput');
    if (parseUrlInput) {
        parseUrlInput.value = url;
    }
    
    const openBtn = document.getElementById('openInNewBtn');
    if (openBtn) {
        openBtn.style.display = 'inline-block';
    }

    if (window.currentHls) {
        window.currentHls.destroy();
        window.currentHls = null;
    }

    if (!window.Plyr) {
        video.src = url;
        video.load();
        video.play().catch(e => console.log('自动播放失败:', e));
        return;
    }

    if (!plyrPlayer) {
        plyrPlayer = new window.Plyr(video, {
            controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'fullscreen'],
            clickToPlay: true,
            autoplay: false,
            storage: { enabled: false }
        });
    }

    const isM3U8 = url.toLowerCase().includes('.m3u8');
    const source = {
        type: 'video',
        sources: [{
            src: url,
            type: isM3U8 ? 'application/x-mpegURL' : 'video/mp4'
        }]
    };

    try {
        plyrPlayer.source = source;
        plyrPlayer.play().catch(e => console.log('自动播放失败:', e));
    } catch (e) {
        console.warn('Plyr 初始化失败，回退到原生视频:', e);
        video.src = url;
        video.load();
        video.play().catch(e => console.log('自动播放失败:', e));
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
