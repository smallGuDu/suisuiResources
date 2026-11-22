/**
 * 穗穗资源网 - 主页面逻辑
 */

let currentPage = 1;
let totalPages = 1;
let currentKeyword = '';
let dataSource = 'baofeng'; // 数据源: aosikazy/hongniu/baofeng/xingba（默认暴风影视）
let isSearching = false;    // 是否正在搜索
const displayMode = 'card'; // 卡片模式（海报网格）
let isUnlocked = false;     // 是否已解锁高级内容
const UNLOCK_PASSWORD = '123456'; // 访问密码（可修改）

// 数据源元信息（key: {name, emoji, adult}）
const SOURCE_INFO = {
    baofeng:   { name: '暴风影视', emoji: '🎬', adult: false },
    hongniu:   { name: '红牛资源', emoji: '🐂', adult: false },
    tianya:    { name: '天涯资源', emoji: '🌊', adult: false },
    feifan:    { name: '非凡资源', emoji: '🚀', adult: false },
    jinying:   { name: '金鹰资源', emoji: '🦅', adult: false },
    ruyi:      { name: '如意资源', emoji: '🪷', adult: false },
    haohua:    { name: '豪华资源', emoji: '💎', adult: false },
    aosikazy:  { name: '奥斯卡资源', emoji: '🏆', adult: true },
    xingba:    { name: '杏吧资源', emoji: '🔞', adult: true },
    jipin:     { name: '新极品资源', emoji: '🔞', adult: true },
    fanqie:    { name: '番茄资源', emoji: '🔞', adult: true },
    naixiang:  { name: '奶香香资源', emoji: '🔞', adult: true },
    xiangjiao: { name: '香蕉资源网', emoji: '🔞', adult: true },
};

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function sourceLabel(key) {
    const info = SOURCE_INFO[key];
    return info ? `${info.emoji} ${info.name}` : key;
}

async function loadVisitStats() {
    const visitCountEl = document.getElementById('visitCount');
    const visitTotalEl = document.getElementById('visitTotal');

    if (!visitCountEl || !visitTotalEl) return;

    try {
        const response = await fetch('https://w.saobby.com/api/visit/ijvvjjt4');
        const result = await response.json();

        if (result && result.success && result.data) {
            visitCountEl.textContent = result.data.ips || 0;
            visitTotalEl.textContent = result.data.visits || 0;
        }
    } catch (error) {
        console.warn('访问量统计加载失败:', error);
    }
}

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', function() {
    loadSettings();
    checkUnlockStatus();
    updateActiveSourceLabel();
    checkVersionUpdate();
    restoreSearchState();
    loadVisitStats();
    
    document.getElementById('searchInput').addEventListener('keyup', function(e) {
        if (e.key === 'Enter') searchVideos();
    });
    
    // 版本号点击显示更新弹窗
    document.getElementById('versionBadge').addEventListener('click', function() {
        showVersionUpdateModal();
    });
});

// ========== 设置面板 ==========
function toggleSettings() {
    const panel = document.getElementById('settingsPanel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function changeDataSource(source) {
    dataSource = source;
    updateActiveSourceLabel();
}

function updateActiveSourceLabel() {
    const label = document.getElementById('activeSourceLabel');
    if (label) {
        const info = SOURCE_INFO[dataSource];
        label.textContent = info ? `[${info.name}]` : `[${dataSource}]`;
    }
}

function changeDisplayMode(mode) {
    // 已废弃，保持文字模式
}

function saveSettings() {
    localStorage.setItem('sszy_dataSource', dataSource);
    toggleSettings();
    updateActiveSourceLabel();
    if (isSearching) {
        searchVideos();
    }
}

function loadSettings() {
    try {
        const source = localStorage.getItem('sszy_dataSource');
        if (source) {
            dataSource = source;
            document.querySelectorAll('input[name="dataSource"]').forEach(r => {
                r.checked = r.value === source;
            });
        }
    } catch(e) {}
    
    // 如果没有保存的设置，默认选中暴风影视（综合资源）
    if (!localStorage.getItem('sszy_dataSource')) {
        dataSource = 'baofeng';
        document.querySelectorAll('input[name="dataSource"]').forEach(r => {
            r.checked = r.value === 'baofeng';
        });
    }
}

function checkUnlockStatus() {
    const unlocked = localStorage.getItem('sszy_unlocked');
    if (unlocked === 'true') {
        isUnlocked = true;
        updateUnlockUI(true);
    } else {
        isUnlocked = false;
        updateUnlockUI(false);
    }
}

function unlockContent() {
    const password = document.getElementById('unlockPassword').value;
    if (password === UNLOCK_PASSWORD) {
        isUnlocked = true;
        localStorage.setItem('sszy_unlocked', 'true');
        updateUnlockUI(true);
        alert('解锁成功！');
    } else {
        alert('密码错误，请重试');
        document.getElementById('unlockPassword').value = '';
    }
}

function updateUnlockUI(unlocked) {
    const sourceGroup = document.getElementById('sourceSettingsGroup');
    const aosikazyOption = document.getElementById('aosikazyOption');
    const xingbaOption = document.getElementById('xingbaOption');
    const jipinOption = document.getElementById('jipinOption');
    const fanqieOption = document.getElementById('fanqieOption');
    const naixiangOption = document.getElementById('naixiangOption');
    const xiangjiaoOption = document.getElementById('xiangjiaoOption');
    const status = document.getElementById('unlockStatus');
    
    if (unlocked) {
        sourceGroup.classList.remove('locked');
        // 显示所有成人资源选项
        if (aosikazyOption) {
            aosikazyOption.style.display = 'inline-flex';
        }
        if (xingbaOption) {
            xingbaOption.style.display = 'inline-flex';
        }
        if (jipinOption) {
            jipinOption.style.display = 'inline-flex';
        }
        if (fanqieOption) {
            fanqieOption.style.display = 'inline-flex';
        }
        if (naixiangOption) {
            naixiangOption.style.display = 'inline-flex';
        }
        if (xiangjiaoOption) {
            xiangjiaoOption.style.display = 'inline-flex';
        }
        status.textContent = '✅ 已解锁：成人资源可用';
        status.classList.add('unlocked');
    } else {
        sourceGroup.classList.add('locked');
        // 隐藏成人资源选项（奥斯卡、杏吧、新极品和番茄）
        if (aosikazyOption) {
            aosikazyOption.style.display = 'none';
        }
        if (xingbaOption) {
            xingbaOption.style.display = 'none';
        }
        if (jipinOption) {
            jipinOption.style.display = 'none';
        }
        if (fanqieOption) {
            fanqieOption.style.display = 'none';
        }
        if (naixiangOption) {
            naixiangOption.style.display = 'none';
        }
        if (xiangjiaoOption) {
            xiangjiaoOption.style.display = 'none';
        }
        status.textContent = '🔒 隐藏资源不可用';
        status.classList.remove('unlocked');
        // 强制切换到综合资源（暴风影视）
        dataSource = 'baofeng';
        document.querySelectorAll('input[name="dataSource"]').forEach(r => {
            r.checked = r.value === 'baofeng';
        });
    }
}

function closeAnnouncement() {
    document.getElementById('announcementBar').style.display = 'none';
}

// ========== 版本更新检查 ==========
async function checkVersionUpdate() {
    try {
        const response = await fetch('https://tv.soliar.top/versions.json');
        if (!response.ok) return;
        
        const versionData = await response.json();
        const currentVersion = versionData.currentVersion;
        const localVersion = localStorage.getItem('sszy_version');
        const skippedVersions = JSON.parse(localStorage.getItem('sszy_skipped_versions') || '[]');
        
        // 检查是否跳过了当前版本
        if (skippedVersions.includes(currentVersion)) {
            return; // 用户选择了跳过此版本
        }
        
        // 如果本地没有版本记录，或者版本不同，显示更新提示
        if (!localVersion || localVersion !== currentVersion) {
            // 查找最新版本信息
            const latestVersion = versionData.versions[0];
            if (latestVersion) {
                showVersionModal(latestVersion);
                // 保存当前版本到本地存储
                localStorage.setItem('sszy_version', currentVersion);
            }
        }
    } catch (error) {
        console.error('检查版本更新失败:', error);
    }
}

function showVersionModal(versionInfo) {
    const modal = document.getElementById('versionModal');
    if (!modal) return;
    
    // 填充版本信息
    document.getElementById('versionNumber').textContent = `v${versionInfo.version}`;
    document.getElementById('versionDate').textContent = `发布日期：${versionInfo.releaseDate}`;
    
    // 填充更新内容
    const updateNotesList = document.getElementById('updateNotes');
    if (updateNotesList && versionInfo.updateNotes) {
        updateNotesList.innerHTML = versionInfo.updateNotes.map(note => `<li>${note}</li>`).join('');
    }
    
    // 填充新功能
    const newFeaturesList = document.getElementById('newFeatures');
    if (newFeaturesList && versionInfo.features) {
        newFeaturesList.innerHTML = versionInfo.features.map(feature => `<li>${feature}</li>`).join('');
    }
    
    // 填充问题修复
    const bugFixesList = document.getElementById('bugFixes');
    if (bugFixesList && versionInfo.bugFixes) {
        bugFixesList.innerHTML = versionInfo.bugFixes.map(fix => `<li>${fix}</li>`).join('');
    }
    
    // 显示弹窗
    modal.style.display = 'flex';
    
    // 如果是强制更新，隐藏关闭按钮（只保留"我知道了"）
    if (versionInfo.isRequired) {
        const closeBtn = modal.querySelector('.version-modal-close');
        if (closeBtn) closeBtn.style.display = 'none';
    }
}

function closeVersionModal() {
    const modal = document.getElementById('versionModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// ========== 搜索状态保存与恢复 ==========
function saveSearchState() {
    if (currentKeyword) {
        sessionStorage.setItem('sszy_search_keyword', currentKeyword);
        sessionStorage.setItem('sszy_search_page', currentPage);
        sessionStorage.setItem('sszy_search_source', dataSource);
    }
}

function restoreSearchState() {
    const keyword = sessionStorage.getItem('sszy_search_keyword');
    const page = sessionStorage.getItem('sszy_search_page');
    const source = sessionStorage.getItem('sszy_search_source');
    
    if (keyword && page) {
        // 恢复搜索关键词
        document.getElementById('searchInput').value = keyword;
        currentKeyword = keyword;
        currentPage = parseInt(page);
        if (source) {
            dataSource = source;
            document.querySelectorAll('input[name="dataSource"]').forEach(r => {
                r.checked = r.value === source;
            });
            updateActiveSourceLabel();
        }
        // 自动重新搜索
        isSearching = true;
        const grid = document.getElementById('videoGrid');
        grid.innerHTML = '<div class="loading">正在恢复搜索结果...</div>';
        
        API.searchVod(currentKeyword, currentPage, dataSource).then(data => {
            renderResults(data);
        }).catch(error => {
            grid.innerHTML = '<div class="error-msg"><span class="error-icon">😵</span>恢复搜索结果失败，请重新搜索</div>';
            console.error('恢复搜索失败:', error);
        });
        
        // 清除已恢复的状态
        sessionStorage.removeItem('sszy_search_keyword');
        sessionStorage.removeItem('sszy_search_page');
        sessionStorage.removeItem('sszy_search_source');
    }
}

// ========== 版本号点击显示更新弹窗 ==========
async function showVersionUpdateModal() {
    try {
        // 先尝试从远程获取
        const response = await fetch('https://raw.githubusercontent.com/smallGuDu/suisuiResources/refs/heads/main/versions.json');
        if (response.ok) {
            const versionData = await response.json();
            if (versionData.versions && versionData.versions.length > 0) {
                showVersionModal(versionData.versions[0]);
                return;
            }
        }
    } catch (error) {
        console.log('远程获取版本信息失败，使用本地版本信息');
    }
    
    // 如果远程获取失败，使用本地 versions.json
    try {
        const response = await fetch('versions.json');
        if (response.ok) {
            const versionData = await response.json();
            if (versionData.versions && versionData.versions.length > 0) {
                showVersionModal(versionData.versions[0]);
                return;
            }
        }
    } catch (error) {
        console.error('获取版本信息失败:', error);
    }
    
    // 最后兜底：显示当前版本信息
    const modal = document.getElementById('versionModal');
    if (modal) {
        document.getElementById('versionNumber').textContent = 'v1.1.0';
        document.getElementById('versionDate').textContent = '发布日期：2026-07-25';
        document.getElementById('updateNotes').innerHTML = '<li>当前版本信息</li>';
        document.getElementById('newFeatures').innerHTML = '<li>豪华资源数据源支持</li><li>改进的HTML解析器</li>';
        document.getElementById('bugFixes').innerHTML = '<li>修复部分搜索结果解析问题</li>';
        modal.style.display = 'flex';
    }
}

// ========== 搜索 ==========
async function searchVideos() {
    const keyword = document.getElementById('searchInput').value.trim();
    if (!keyword) {
        document.getElementById('videoGrid').innerHTML = '<div class="loading">请输入关键词搜索</div>';
        document.getElementById('pagination').innerHTML = '';
        isSearching = false;
        return;
    }
    
    currentKeyword = keyword;
    currentPage = 1;
    isSearching = true;
    
    const grid = document.getElementById('videoGrid');
    grid.innerHTML = '<div class="loading">正在搜索...</div>';
    
    try {
        const data = await API.searchVod(keyword, currentPage, dataSource);
        renderResults(data);
    } catch (error) {
        renderSearchError(error);
    }
}

// ========== 搜索错误渲染（含重试与切换源提示） ==========
function renderSearchError(error) {
    const grid = document.getElementById('videoGrid');
    const errorMessage = error && error.message ? error.message : '搜索失败，请稍后重试';
    const currentInfo = SOURCE_INFO[dataSource] || { name: dataSource };
    
    grid.innerHTML = `<div class="error-msg">
        <span class="error-icon">😵</span>
        <div class="error-text">${escapeHtml(errorMessage)}</div>
        <div class="error-sub">当前数据源「${escapeHtml(currentInfo.name)}」可能不可用</div>
        <div class="error-actions">
            <button class="retry-btn" onclick="searchVideos()">🔄 重试</button>
            <button class="switch-source-btn" onclick="toggleSettings()">📡 切换数据源</button>
        </div>
    </div>`;
    console.error('搜索失败:', error);
}

// ========== 翻页 ==========
function renderPagination(container, current, total) {
    if (total <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let html = '';
    html += `<button class="page-btn" onclick="changePage(${current - 1})" ${current <= 1 ? 'disabled' : ''}>上一页</button>`;
    
    let start = Math.max(1, current - 2);
    let end = Math.min(total, current + 2);
    
    if (start > 1) {
        html += `<button class="page-btn" onclick="changePage(1)">1</button>`;
        if (start > 2) html += `<span class="page-ellipsis">...</span>`;
    }
    for (let i = start; i <= end; i++) {
        html += `<button class="page-btn ${i === current ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
    }
    if (end < total) {
        if (end < total - 1) html += `<span class="page-ellipsis">...</span>`;
        html += `<button class="page-btn" onclick="changePage(${total})">${total}</button>`;
    }
    
    html += `<button class="page-btn" onclick="changePage(${current + 1})" ${current >= total ? 'disabled' : ''}>下一页</button>`;
    container.innerHTML = html;
}

async function changePage(page) {
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    const grid = document.getElementById('videoGrid');
    grid.innerHTML = '<div class="loading">正在加载...</div>';
    
    try {
        const data = await API.searchVod(currentKeyword, page, dataSource);
        renderResults(data);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
        renderSearchError(error);
    }
}
function renderResults(data, keyword) {
    const grid = document.getElementById('videoGrid');
    const pagination = document.getElementById('pagination');
    
    if (!data || !data.list || data.list.length === 0) {
        grid.innerHTML = '<div class="empty-msg"><span class="empty-icon">📭</span>暂无数据<div class="empty-sub">换个关键词，或到「设置」切换数据源试试</div></div>';
        pagination.innerHTML = '';
        return;
    }
    
    let list = data.list;
    totalPages = data.pagecount || Math.ceil((data.total || list.length) / 24) || 1;
    
    let html = '';
    list.forEach(item => {
        const title = item.vod_name || item.name || '未知';
        const id = item.vod_id || item.id || '';
        const type = item.type_name || item.type || '';
        const year = item.vod_year || item.year || '';
        const date = item.vod_time || '';
        const pic = item.vod_pic || item.pic || '';
        const remarks = item.vod_remarks || type;
        
        const badge = remarks ? `<span class="card-badge">${escapeHtml(remarks)}</span>` : '';
        const imgHtml = pic
            ? `<img class="card-img" src="${escapeHtml(pic)}" alt="${escapeHtml(title)}" loading="lazy" onerror="this.onerror=null;this.style.display='none';this.parentNode.classList.add('no-img');">`
            : `<div class="card-img no-img-placeholder"><span>${escapeHtml(title.charAt(0))}</span></div>`;
        
        html += `<div class="video-card" onclick="goToPlayer('${escapeHtml(id)}')">
            <div class="card-img-container">${imgHtml}${badge}</div>
            <div class="card-info">
                <div class="card-title" title="${escapeHtml(title)}">${escapeHtml(title)}</div>
                <div class="card-meta">
                    <span class="card-type">${escapeHtml(type)}</span>
                    <span class="card-year">${escapeHtml(date || year || '')}</span>
                </div>
            </div>
        </div>`;
    });
    
    grid.innerHTML = html;
    renderPagination(pagination, currentPage, totalPages);
}

function goToPlayer(id) {
    if (id) {
        // 保存当前搜索状态，以便返回时恢复
        saveSearchState();
        window.location.href = `pages/player.html?id=${id}&source=${dataSource}`;
    }
}
