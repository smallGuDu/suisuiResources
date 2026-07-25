/**
 * 穗穗资源网 - API爬虫模块
 * 通过爬取奥斯卡资源站HTML页面获取数据
 */

const API = {
    // 基础配置
    siteUrl: 'https://aosikazy.com',
    // JSON备用接口
    jsonApi: 'https://aosikazy.com/api.php/provide/vod',
    // 图片域名
    imgDomain: 'https://mdutpianzxusifas.com',
    // 红牛资源配置
    hongniuSiteUrl: 'https://hongniuzy.net',
    hongniuImgDomain: 'https://hongniuzyimage.com',
    // 暴风影视配置
    baofengApi: 'https://macapi1.com/maccms/json/baofeng',
    baofengImgDomain: 'https://img.picbf.com',
    // 杏吧资源配置
    xingbaSiteUrl: 'https://sex8zy1.com',
    xingbaImgDomain: 'https://picc.sex8sex855.com',
    // 豪华资源配置
    haohuaSiteUrl: 'https://haohuazy.com',
    haohuaImgDomain: 'https://hhmage.com',
    // CORS代理 - 解决跨域（用户自建）
    corsProxy: 'https://kuayu.soliar.top/api/proxy?url=',
    useProxy: true,
    // 解析接口
    parsers: [
        { name: '解析接口①', url: 'https://aojiexi.com/play.html?url=' },
        { name: '解析接口②', url: 'https://aojiexi.com/?url=' },
        { name: '解析接口③', url: 'https://askvodbf.com/?url=' }
    ],
    currentParser: 0,

    /** 获取带代理的URL */
    getProxyUrl(url) {
        if (this.useProxy && this.corsProxy) {
            return `${this.corsProxy}${encodeURIComponent(url)}`;
        }
        return url;
    },

    /**
     * ========== 获取视频列表 ==========
     * 优先使用JSON接口获取列表数据
     */
    async getVodList(type = '', page = 1, limit = 24) {
        try {
            let url = `${this.jsonApi}/?ac=list&t=${encodeURIComponent(type)}&pg=${page}&pagesize=${limit}`;
            const response = await fetch(this.getProxyUrl(url));
            const text = await response.text();
            return this._parseJson(text);
        } catch (error) {
            console.error('获取视频列表失败:', error);
            throw error;
        }
    },

    /**
     * ========== 搜索视频 ==========
     * @param {string} keyword - 搜索关键词
     * @param {number} page - 页码
     * @param {string} source - 数据源: 'aosikazy' | 'hongniu' | 'baofeng' | 'xingba' | 'haohua'
     */
    async searchVod(keyword, page = 1, source = 'aosikazy') {
        if (source === 'hongniu') {
            return this._searchHongniu(keyword, page);
        }
        
        if (source === 'baofeng') {
            return this._searchBaofeng(keyword, page);
        }
        
        if (source === 'xingba') {
            return this._searchXingba(keyword, page);
        }
        
        if (source === 'haohua') {
            return this._searchHaohua(keyword, page);
        }
        
        // 奥斯卡资源搜索
        try {
            let url = `${this.siteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseSearchPage(html, keyword);
        } catch (error) {
            console.error('搜索失败，尝试JSON接口:', error);
            try {
                let url = `${this.jsonApi}/?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
                const response = await fetch(this.getProxyUrl(url));
                const text = await response.text();
                return this._parseJson(text);
            } catch (e2) {
                throw error;
            }
        }
    },
    
    /**
     * 红牛资源搜索
     */
    async _searchHongniu(keyword, page = 1) {
        try {
            let url = `${this.hongniuSiteUrl}/index.php/vod/search.html?wd=${encodeURIComponent(keyword)}&submit=search`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseHongniuSearchPage(html, keyword);
        } catch (error) {
            console.error('红牛资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 暴风影视搜索
     */
    async _searchBaofeng(keyword, page = 1) {
        try {
            let url = `${this.baofengApi}/?ac=list&wd=${encodeURIComponent(keyword)}&pg=${page}&limit=50`;
            const response = await fetch(this.getProxyUrl(url));
            const text = await response.text();
            return this._parseBaofengList(text);
        } catch (error) {
            console.error('暴风影视搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 杏吧资源搜索
     */
    async _searchXingba(keyword, page = 1) {
        try {
            let url = `${this.xingbaSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseXingbaSearchPage(html, keyword);
        } catch (error) {
            console.error('杏吧资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 豪华资源搜索
     */
    async _searchHaohua(keyword, page = 1) {
        try {
            let url = `${this.haohuaSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html?ac=detail`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseHaohuaSearchPage(html, keyword);
        } catch (error) {
            console.error('豪华资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 解析杏吧资源搜索页面
     */
    _parseXingbaSearchPage(html, keyword) {
        const list = [];
        
        // 杏吧资源搜索结果格式: <a href="/index.php/vod/detail/id/131044.html" class="row">
        const rowRegex = /<a[^>]*href="([^"]*\/detail\/id\/(\d+)\.html)"[^>]*class="row"[^>]*>([\s\S]*?)<\/a>/g;
        let match;
        
        while ((match = rowRegex.exec(html)) !== null) {
            const id = match[2];
            const content = match[3];
            
            // 提取标题 (第一个li)
            const titleMatch = content.match(/<li[^>]*>(.*?)<\/li>/);
            const title = titleMatch ? titleMatch[1].trim() : '';
            
            // 提取类型和时间 (第二和第三个li)
            const liMatches = content.match(/<li[^>]*>(.*?)<\/li>/g);
            let type = '', date = '';
            if (liMatches && liMatches.length >= 3) {
                type = liMatches[1] ? liMatches[1].replace(/<\/?li[^>]*>/g, '').trim() : '';
                date = liMatches[2] ? liMatches[2].replace(/<\/?li[^>]*>/g, '').trim() : '';
            }
            
            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: this._stripHtml(title),
                    type_name: this._stripHtml(type),
                    vod_year: date ? date.substring(0, 4) : '',
                    vod_time: date,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: this._stripHtml(type)
                });
            }
        }
        
        // 提取分页信息
        let pagecount = 1;
        const pageRegex = /<a[^>]*href="[^"]*\/search\/page\/(\d+)\/[^"]*"[^>]*>(\d+)<\/a>/g;
        let pageMatch;
        while ((pageMatch = pageRegex.exec(html)) !== null) {
            const num = parseInt(pageMatch[2]);
            if (num > pagecount) pagecount = num;
        }
        
        // 检查当前页
        const currentPageMatch = html.match(/<a[^>]*class="actave"[^>]*>(\d+)<\/a>/);
        if (currentPageMatch) {
            const num = parseInt(currentPageMatch[1]);
            if (num > pagecount) pagecount = num;
        }

        return {
            list: list,
            total: list.length,
            pagecount: Math.max(pagecount, 1)
        };
    },
    
    /**
     * 解析暴风影视列表数据
     */
    _parseBaofengList(text) {
        const data = this._parseJson(text);
        if (!data || !data.list) {
            return { list: [], total: 0, pagecount: 1 };
        }
        
        const list = data.list.map(item => ({
            vod_id: item.vod_id,
            vod_name: item.vod_name,
            type_name: item.type_name || item.vod_class || '',
            vod_year: item.vod_year || '',
            vod_time: item.vod_time || '',
            vod_pic: this.getImageUrl(item.vod_pic, 'baofeng'),
            vod_score: item.vod_score || '',
            vod_remarks: item.vod_remarks || '',
            vod_actor: item.vod_actor || '',
            vod_director: item.vod_director || '',
            vod_content: item.vod_content || item.vod_blurb || '',
            vod_play_url: item.vod_play_url || '',
            vod_play_from: item.vod_play_from || '暴风影视'
        }));
        
        return {
            list: list,
            total: data.total || list.length,
            pagecount: data.pagecount || 1
        };
    },
    
    /**
     * 解析红牛资源搜索页面
     */
    _parseHongniuSearchPage(html, keyword) {
        const list = [];
        
        // 红牛资源搜索结果格式: <ul><li><span class="xing_vb4"><a href="/index.php/vod/detail/id/BBwCCS.html?ac=detail">标题</a></span><span class="xing_vb5">类型</span><span class="xing_vb7">时间</span></li></ul>
        const rowRegex = /<li[^>]*>[\s\S]*?<span[^>]*class="xing_vb4"[^>]*>[\s\S]*?<a[^>]*href="([^"]*\/detail\/id\/([^"]+)\.html[^"]*)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/span>[\s\S]*?<span[^>]*class="xing_vb5"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*class="xing_vb7"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<\/li>/g;
        let match;
        
        while ((match = rowRegex.exec(html)) !== null) {
            const id = match[2];
            const title = this._stripHtml(match[3]);
            const type = this._stripHtml(match[4]);
            const date = this._stripHtml(match[5]);
            
            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: type,
                    vod_year: date ? date.substring(0, 4) : '',
                    vod_time: date,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: type
                });
            }
        }
        
        // 提取分页信息
        let pagecount = 1;
        const pageRegex = /<a[^>]*class="page_link"[^>]*href="[^"]*\/search\/page\/(\d+)\/[^"]*"[^>]*>(\d+)<\/a>/g;
        let pageMatch;
        while ((pageMatch = pageRegex.exec(html)) !== null) {
            const num = parseInt(pageMatch[2]);
            if (num > pagecount) pagecount = num;
        }
        
        // 检查当前页
        const currentPageMatch = html.match(/<a[^>]*class="page_link page_current"[^>]*>(\d+)<\/a>/);
        if (currentPageMatch) {
            const num = parseInt(currentPageMatch[1]);
            if (num > pagecount) pagecount = num;
        }

        return {
            list: list,
            total: list.length,
            pagecount: Math.max(pagecount, 1)
        };
    },

    /**
     * ========== 获取视频详情 ==========
     * @param {string} id - 视频ID
     * @param {string} source - 数据源: 'aosikazy' | 'hongniu' | 'baofeng' | 'xingba' | 'haohua'
     */
    async getVodDetail(id, source = 'aosikazy') {
        if (source === 'hongniu') {
            return this._getHongniuDetail(id);
        }
        
        if (source === 'baofeng') {
            return this._getBaofengDetail(id);
        }
        
        if (source === 'xingba') {
            return this._getXingbaDetail(id);
        }
        
        if (source === 'haohua') {
            return this._getHaohuaDetail(id);
        }
        
        // 奥斯卡资源详情
        try {
            let url = `${this.siteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseDetailPage(html, id);
        } catch (error) {
            console.error('获取详情失败，尝试JSON接口:', error);
            try {
                let url = `${this.jsonApi}/?ac=detail&ids=${encodeURIComponent(id)}`;
                const response = await fetch(this.getProxyUrl(url));
                const text = await response.text();
                return this._parseJson(text);
            } catch (e2) {
                throw error;
            }
        }
    },
    
    /**
     * 获取红牛资源详情
     */
    async _getHongniuDetail(id) {
        try {
            let url = `${this.hongniuSiteUrl}/index.php/vod/detail/id/${id}.html?ac=detail`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseHongniuDetailPage(html, id);
        } catch (error) {
            console.error('获取红牛资源详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 获取暴风影视详情
     */
    async _getBaofengDetail(id) {
        try {
            let url = `${this.baofengApi}/?ac=videolist&ids=${id}`;
            const response = await fetch(this.getProxyUrl(url));
            const text = await response.text();
            const data = this._parseJson(text);
            
            if (!data || !data.list || data.list.length === 0) {
                return { list: [] };
            }
            
            const vod = data.list[0];
            return {
                list: [{
                    vod_id: vod.vod_id,
                    vod_name: vod.vod_name,
                    vod_pic: this.getImageUrl(vod.vod_pic, 'baofeng'),
                    type_name: vod.type_name || vod.vod_class || '',
                    vod_year: vod.vod_year || '',
                    vod_actor: vod.vod_actor || '',
                    vod_director: vod.vod_director || '',
                    vod_content: vod.vod_content || vod.vod_blurb || '',
                    vod_play_url: vod.vod_play_url || '',
                    vod_play_from: vod.vod_play_from || '暴风影视',
                    vod_score: vod.vod_score || '',
                    vod_remarks: vod.vod_remarks || '',
                    vod_area: vod.vod_area || '',
                    vod_lang: vod.vod_lang || ''
                }]
            };
        } catch (error) {
            console.error('获取暴风影视详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 获取杏吧资源详情
     */
    async _getXingbaDetail(id) {
        try {
            let url = `${this.xingbaSiteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseXingbaDetailPage(html, id);
        } catch (error) {
            console.error('获取杏吧资源详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 获取豪华资源详情
     */
    async _getHaohuaDetail(id) {
        try {
            let url = `${this.haohuaSiteUrl}/index.php/vod/detail/id/${id}.html?ac=detail`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseHaohuaDetailPage(html, id);
        } catch (error) {
            console.error('获取豪华资源详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 解析杏吧资源详情页面
     */
    _parseXingbaDetailPage(html, id) {
        // 提取标题: <h1 class="limit">xxx</h1>
        const titleMatch = html.match(/<h1[^>]*class="limit"[^>]*>([\s\S]*?)<\/h1>/);
        const title = titleMatch ? this._stripHtml(titleMatch[1]) : '未知';
        
        // 提取图片: <img id="detail-img" src="xxx">
        let pic = '';
        const imgMatch = html.match(/<img[^>]*id="detail-img"[^>]*src="([^"]+)"/);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取类型、年份、片长: 从.content p中
        let type = '', year = '', duration = '';
        const pRegex = /<p>([\s\S]*?)<\/p>/g;
        let pMatch;
        while ((pMatch = pRegex.exec(html)) !== null) {
            const pContent = this._stripHtml(pMatch[1]);
            if (pContent.includes('类型')) {
                // 杏吧的类型可能在span中，也可能在p标签文本中
                const spanMatch = pMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch && this._stripHtml(spanMatch[1])) {
                    type = this._stripHtml(spanMatch[1]);
                } else {
                    // 从面包屑导航提取类型
                    const breadcrumbMatch = html.match(/<a[^>]*href="[^"]*\/type\/id\/(\d+)\.html"[^>]*>([^<]+)<\/a>/);
                    if (breadcrumbMatch) {
                        type = this._stripHtml(breadcrumbMatch[2]);
                    }
                }
            } else if (pContent.includes('上映日期')) {
                const dMatch = pMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (dMatch) year = this._stripHtml(dMatch[1]).substring(0, 4);
            } else if (pContent.includes('片长')) {
                duration = pContent.replace('片长：', '').trim();
            }
        }
        
        // 如果类型还是空的，从页面导航中提取
        if (!type) {
            const navMatch = html.match(/<a[^>]*href="[^"]*\/type\/id\/\d+\.html"[^>]*>([^<]+)<\/a>/g);
            if (navMatch && navMatch.length >= 2) {
                // 最后一个通常是当前分类
                const lastNav = navMatch[navMatch.length - 1];
                const typeMatch = lastNav.match(/>([^<]+)</);
                if (typeMatch) type = this._stripHtml(typeMatch[1]);
            }
        }
        
        // 提取简介: .introduction
        let desc = '';
        const introMatch = html.match(/<div[^>]*class="introduction"[^>]*>([\s\S]*?)<\/div>/);
        if (introMatch) {
            desc = this._stripHtml(introMatch[1]).trim();
        }
        
        // 提取播放地址 - 多种方式尝试
        let playUrl = '';
        
        // 方式1: input[id^="playId"] value="HD$https://..."
        const inputRegex = /<input[^>]*id="playId\d+"[^>]*value="([^"]+)"/g;
        let inputMatch;
        while ((inputMatch = inputRegex.exec(html)) !== null) {
            const value = inputMatch[1];
            // 格式: HD$https://xxx.m3u8
            const parts = value.split('$');
            const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
            if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                playUrl = url;
                break;
            }
        }
        
        // 方式2: 如果方式1没找到，查找 .link 中的 input
        if (!playUrl) {
            const linkDivRegex = /<div[^>]*class="link"[^>]*>([\s\S]*?)<\/div>/g;
            let linkMatch;
            while ((linkMatch = linkDivRegex.exec(html)) !== null) {
                const textInputRegex = /<input[^>]*type="text"[^>]*value="([^"]+)"/g;
                let tiMatch;
                while ((tiMatch = textInputRegex.exec(linkMatch[1])) !== null) {
                    const value = tiMatch[1];
                    const parts = value.split('$');
                    const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
                    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                        playUrl = url;
                        break;
                    }
                }
                if (playUrl) break;
            }
        }
        
        // 方式3: 直接从HTML中查找 m3u8 链接
        if (!playUrl) {
            const m3u8Match = html.match(/https?:\/\/[^\s"']+\.m3u8[^\s"']*/);
            if (m3u8Match) {
                playUrl = m3u8Match[0];
            }
        }

        const vodPlayUrl = playUrl ? `第1集$${playUrl}` : '';

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year,
                vod_actor: '',
                vod_director: '',
                vod_content: desc,
                vod_play_url: vodPlayUrl,
                vod_play_from: '杏吧资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },
    
    /**
     * 解析豪华资源搜索页面
     */
    _parseHaohuaSearchPage(html, keyword) {
        const list = [];
        
        // 豪华资源搜索结果格式: <div class="list-item"><span class="list-title"><a href="/index.php/vod/detail/id/56295.html?ac=detail">标题</a></span><span class="list-type">类型</span><span class="list-time">时间</span></div>
        const rowRegex = /<div[^>]*class="list-item"[^>]*>[\s\S]*?<span[^>]*class="list-title"[^>]*>[\s\S]*?<a[^>]*href="([^"]*\/detail\/id\/([^"]+)\.html[^"]*)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/span>[\s\S]*?<span[^>]*class="list-type"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*class="list-time"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<\/div>/g;
        let match;
        
        while ((match = rowRegex.exec(html)) !== null) {
            const id = match[2];
            const title = this._stripHtml(match[3]);
            const type = this._stripHtml(match[4]);
            const date = this._stripHtml(match[5]);
            
            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: type,
                    vod_year: date ? date.substring(0, 4) : '',
                    vod_time: date,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: type
                });
            }
        }
        
        // 提取分页信息
        let pagecount = 1;
        const pageRegex = /<a[^>]*class="page_link"[^>]*href="[^"]*\/search\/page\/(\d+)\/[^"]*"[^>]*>(\d+)<\/a>/g;
        let pageMatch;
        while ((pageMatch = pageRegex.exec(html)) !== null) {
            const num = parseInt(pageMatch[2]);
            if (num > pagecount) pagecount = num;
        }
        
        // 检查当前页
        const currentPageMatch = html.match(/<a[^>]*class="page_link page_current"[^>]*>(\d+)<\/a>/);
        if (currentPageMatch) {
            const num = parseInt(currentPageMatch[1]);
            if (num > pagecount) pagecount = num;
        }

        return {
            list: list,
            total: list.length,
            pagecount: Math.max(pagecount, 1)
        };
    },
    
    /**
     * 解析豪华资源详情页面
     */
    _parseHaohuaDetailPage(html, id) {
        // 提取标题: <h2>标题</h2>
        const titleMatch = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
        const title = titleMatch ? this._stripHtml(titleMatch[1]) : '未知';
        
        // 提取图片: <img class="lazy" src="xxx" alt="标题" />
        let pic = '';
        const imgMatch = html.match(/<img[^>]*class="lazy"[^>]*src="([^"]+)"/);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取类型、年份、主演: 从.vodinfobox li中
        let type = '', year = '', actor = '';
        const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/g;
        let liMatch;
        while ((liMatch = liRegex.exec(html)) !== null) {
            const content = this._stripHtml(liMatch[1]);
            if (content.includes('类型：')) {
                const spanMatch = liMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch) type = this._stripHtml(spanMatch[1]);
            } else if (content.includes('上映：')) {
                const spanMatch = liMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch) year = this._stripHtml(spanMatch[1]).substring(0, 4);
            } else if (content.includes('主演：')) {
                const spanMatch = liMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch) actor = this._stripHtml(spanMatch[1]);
            }
        }
        
        // 提取简介: .vodplayinfo
        let desc = '';
        const introMatch = html.match(/<div[^>]*class="vodplayinfo"[^>]*>([\s\S]*?)<\/div>/);
        if (introMatch) {
            desc = this._stripHtml(introMatch[1]).trim();
        }
        
        // 提取播放地址: <a title='第1集' href='https://...'>第1集$https://...</a>
        const playLinks = [];
        const playLinkRegex = /<a[^>]*title='([^']*集[^']*)'[^>]*href='([^']+)'[^>]*>([\s\S]*?)<\/a>/g;
        let playMatch;
        while ((playMatch = playLinkRegex.exec(html)) !== null) {
            const episodeName = playMatch[1];
            const url = playMatch[2];
            if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                playLinks.push(`${episodeName}$${url}`);
            }
        }
        
        const vodPlayUrl = playLinks.length > 0 ? playLinks.join('#') : '';

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year,
                vod_actor: actor,
                vod_content: desc,
                vod_play_url: vodPlayUrl,
                vod_play_from: '豪华资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },
    
    /**
     * 解析红牛资源详情页面
     */
    _parseHongniuDetailPage(html, id) {
        // 提取标题: <h2>标题</h2>
        const titleMatch = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
        const title = titleMatch ? this._stripHtml(titleMatch[1]) : '未知';
        
        // 提取图片: <img class="lazy" src="xxx" alt="标题" />
        let pic = '';
        const imgMatch = html.match(/<img[^>]*class="lazy"[^>]*src="([^"]+)"/);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取类型、年份、主演: 从.vodinfobox li中
        let type = '', year = '', actor = '';
        const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/g;
        let liMatch;
        while ((liMatch = liRegex.exec(html)) !== null) {
            const content = this._stripHtml(liMatch[1]);
            if (content.includes('类型：')) {
                const spanMatch = liMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch) type = this._stripHtml(spanMatch[1]);
            } else if (content.includes('上映：')) {
                const spanMatch = liMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch) year = this._stripHtml(spanMatch[1]).substring(0, 4);
            } else if (content.includes('主演：')) {
                const spanMatch = liMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (spanMatch) actor = this._stripHtml(spanMatch[1]);
            }
        }
        
        // 提取简介: .vodplayinfo
        let desc = '';
        const introMatch = html.match(/<div[^>]*class="vodplayinfo"[^>]*>([\s\S]*?)<\/div>/);
        if (introMatch) {
            desc = this._stripHtml(introMatch[1]).trim();
        }
        
        // 提取播放地址: <a title='第1集' href='https://...'>第1集$https://...</a>
        // 需要提取所有集数，而不仅仅是第一个
        const playLinks = [];
        const playLinkRegex = /<a[^>]*title='([^']*集[^']*)'[^>]*href='([^']+)'[^>]*>([\s\S]*?)<\/a>/g;
        let playMatch;
        while ((playMatch = playLinkRegex.exec(html)) !== null) {
            const episodeName = playMatch[1];
            const url = playMatch[2];
            if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                playLinks.push(`${episodeName}$${url}`);
            }
        }
        
        const vodPlayUrl = playLinks.length > 0 ? playLinks.join('#') : '';

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year,
                vod_actor: actor,
                vod_content: desc,
                vod_play_url: vodPlayUrl,
                vod_play_from: '红牛资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },

    /**
     * ========== 解析搜索页面HTML ==========
     * 从 <a class="row"> 中提取搜索结果
     */
    _parseSearchPage(html, keyword) {
        const list = [];
        
        // 用正则提取所有搜索结果行
        // 格式: <a href="/index.php/vod/detail/id/375720.html" class="row">
        const rowRegex = /<a\s+href="([^"]*\/detail\/id\/(\d+)\.html)"[^>]*class="row"[^>]*>([\s\S]*?)<\/a>/g;
        let match;
        
        while ((match = rowRegex.exec(html)) !== null) {
            const id = match[2];
            const content = match[3];
            
            // 提取标题 (第一个li)
            const titleMatch = content.match(/<li[^>]*>(.*?)<\/li>/);
            const title = titleMatch ? titleMatch[1].trim() : '';
            
            // 提取类型 (第二个li)
            const typeMatch = content.match(/<li[^>]*>(.*?)<\/li>/g);
            let type = '', date = '';
            if (typeMatch) {
                // 第一个li是标题
                for (let i = 0; i < typeMatch.length; i++) {
                    const liContent = typeMatch[i].replace(/<\/?li[^>]*>/g, '').trim();
                    if (i === 1) type = liContent;
                    if (i === 2) date = liContent;
                }
            }
            
            // 提取图片 - 从content中的img标签
            let pic = '';
            const imgMatch = content.match(/<img[^>]*src="([^"]+)"/);
            if (imgMatch) pic = imgMatch[1];
            
            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: this._stripHtml(title),
                    type_name: this._stripHtml(type),
                    vod_year: date ? date.substring(0, 4) : '',
                    vod_time: date,
                    vod_pic: pic,
                    vod_score: '',
                    vod_remarks: this._stripHtml(type)
                });
            }
        }
        
        // 提取分页信息
        let pagecount = 1;
        const pageRegex = /<a\s+href="[^"]*\/search\/page\/(\d+)\/[^"]*">(\d+)<\/a>/g;
        let pageMatch;
        while ((pageMatch = pageRegex.exec(html)) !== null) {
            const num = parseInt(pageMatch[2]);
            if (num > pagecount) pagecount = num;
        }
        
        // 也检查当前页
        const currentPageMatch = html.match(/<a\s+href="javascript:;"[^>]*class="actave"[^>]*>(\d+)<\/a>/);
        if (currentPageMatch) {
            const num = parseInt(currentPageMatch[1]);
            if (num > pagecount) pagecount = num;
        }

        return {
            list: list,
            total: list.length,
            pagecount: Math.max(pagecount, 1)
        };
    },

    /**
     * ========== 解析详情页面HTML ==========
     * 提取标题、图片、类型、年份、主演、简介、播放地址
     */
    _parseDetailPage(html, id) {
        // 提取标题: <h1 class="limit">xxx</h1>
        const titleMatch = html.match(/<h1[^>]*class="limit"[^>]*>([\s\S]*?)<\/h1>/);
        const title = titleMatch ? this._stripHtml(titleMatch[1]) : '未知';
        
        // 提取图片: <img id="detail-img" src="xxx">
        let pic = '';
        const imgMatch = html.match(/<img[^>]*id="detail-img"[^>]*src="([^"]+)"/);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取类型、年份、主演: 从.content p中
        let type = '', year = '', actor = '';
        const pRegex = /<p>([\s\S]*?)<\/p>/g;
        let pMatch;
        while ((pMatch = pRegex.exec(html)) !== null) {
            const pContent = this._stripHtml(pMatch[1]);
            if (pContent.includes('类型')) {
                const tMatch = pMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (tMatch) type = this._stripHtml(tMatch[1]);
            } else if (pContent.includes('上映日期')) {
                const dMatch = pMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (dMatch) year = this._stripHtml(dMatch[1]).substring(0, 4);
            } else if (pContent.includes('主演')) {
                const aMatch = pMatch[1].match(/<span[^>]*>([\s\S]*?)<\/span>/);
                if (aMatch) actor = this._stripHtml(aMatch[1]);
            }
        }
        
        // 提取简介: .introduction
        let desc = '';
        const introMatch = html.match(/<div[^>]*class="introduction"[^>]*>([\s\S]*?)<\/div>/);
        if (introMatch) {
            desc = this._stripHtml(introMatch[1]).trim();
        }
        
        // 提取播放地址: input[id^="playId"] value="第1集$https://..."
        let playUrl = '';
        const inputRegex = /<input[^>]*id="playId\d+"[^>]*value="([^"]+)"/g;
        let inputMatch;
        while ((inputMatch = inputRegex.exec(html)) !== null) {
            const value = inputMatch[1];
            // 格式: 第1集$https://xxx.m3u8
            const parts = value.split('$');
            const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
            if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                playUrl = url;
                break;
            }
        }
        
        // 备用: 查找所有input[type="text"]在.link中
        if (!playUrl) {
            const linkInputRegex = /<div[^>]*class="link"[^>]*>([\s\S]*?)<\/div>/g;
            let linkMatch;
            while ((linkMatch = linkInputRegex.exec(html)) !== null) {
                const textInputRegex = /<input[^>]*type="text"[^>]*value="([^"]+)"/g;
                let tiMatch;
                while ((tiMatch = textInputRegex.exec(linkMatch[1])) !== null) {
                    const value = tiMatch[1];
                    const parts = value.split('$');
                    const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
                    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                        playUrl = url;
                        break;
                    }
                }
                if (playUrl) break;
            }
        }

        const vodPlayUrl = playUrl ? `第1集$${playUrl}` : '';

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year,
                vod_actor: actor,
                vod_content: desc,
                vod_play_url: vodPlayUrl,
                vod_play_from: '穗穗资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },

    /** 解析JSON响应 */
    _parseJson(text) {
        text = text.replace(/^\uFEFF/, '').trim();
        try {
            return JSON.parse(text);
        } catch (e) {
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
            throw e;
        }
    },

    /** 去除HTML标签和实体 */
    _stripHtml(text) {
        if (!text) return '';
        // 先移除HTML标签
        text = text.replace(/<[^>]*>/g, '');
        // 用临时占位符处理HTML实体
        const entities = {
            'amp': '&',
            'nbsp': ' ',
            'lt': '<',
            'gt': '>',
            'quot': '"',
            '#39': "'",
            '#x27': "'",
            '#x2F': '/',
            '#60': '<',
            '#62': '>',
        };
        return text.replace(/&([^;]+);/g, (m, key) => entities[key] || m).trim();
    },

    /** 获取图片完整URL */
    getImageUrl(path, source = 'aosikazy') {
        if (!path) return '';
        if (path.startsWith('http')) return path;
        path = path.replace(/^\/+/, '');
        let domain = this.imgDomain;
        if (source === 'hongniu') domain = this.hongniuImgDomain;
        if (source === 'baofeng') domain = this.baofengImgDomain;
        if (source === 'xingba') domain = this.xingbaImgDomain;
        if (source === 'haohua') domain = this.haohuaImgDomain;
        return `${domain}/${path}`;
    },

    /** 获取播放URL */
    getPlayUrl(url, parserIndex = 0) {
        if (!url) return '';
        const parser = this.parsers[parserIndex] || this.parsers[0];
        return `${parser.url}${url}`;
    },

    /** 解析播放列表 */
    parsePlayLinks(playStr) {
        if (!playStr) return [];
        const links = [];
        const episodes = playStr.split('#');
        episodes.forEach((ep, index) => {
            const parts = ep.split('$');
            if (parts.length >= 2) {
                links.push({
                    name: parts[0].trim() || `第${index + 1}集`,
                    url: parts[1].trim()
                });
            }
        });
        return links;
    },

    toggleProxy(useProxy) {
        this.useProxy = useProxy !== undefined ? useProxy : !this.useProxy;
        return this.useProxy;
    }
};

function toggleCorsProxy() {
    API.toggleProxy();
    alert(`CORS代理已${API.useProxy ? '启用' : '禁用'}，请刷新页面`);
}