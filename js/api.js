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
    // 杏吧JSON接口（备用域名可用，支持 wd 搜索）
    xingbaJsonApi: 'https://xingbazy.com/api.php/provide/vod/',
    // 豪华资源配置
    haohuaSiteUrl: 'https://haohuazy.com',
    haohuaImgDomain: 'https://hhmage.com',
    // 新极品资源配置
    jipinSiteUrl: 'https://jipinvip.com',
    jipinImgDomain: 'https://jipinvipimage.com',
    // 番茄资源配置
    fanqieSiteUrl: 'https://fqzy.me',
    fanqieImgDomain: 'https://fqjpg9.top',
    // 番茄JSON接口（支持 wd 搜索）
    fanqieJsonApi: 'https://fqzy.me/api.php/provide/vod/',
    // 天涯资源配置
    tianyaSiteUrl: 'https://tyyszy.com',
    tianyaImgDomain: 'https://tyyswimg2.com',
    // 如意资源配置
    ruyiSiteUrl: 'https://www.ryzy.tv',
    ruyiImgDomain: 'https://pic.ry-pic.com',
    // 奶香香资源配置
    naixiangSiteUrl: 'https://naixxzy.com',
    naixiangImgDomain: 'https://guzwiayz.com',
    // 香蕉资源网配置
    xiangjiaoSiteUrl: 'http://www.xiangjiaozyw.com',
    xiangjiaoImgDomain: 'https://img.xxibaocdn.com',
    // 非凡资源配置（JSON接口）
    feifanApi: 'http://api.ffzyapi.com/api.php/provide/vod/',
    // 红牛资源JSON接口（比HTML解析更稳，含海报图）
    hongniuJsonApi: 'https://www.hongniuzy2.com/api.php/provide/vod/',
    // 金鹰资源JSON接口（注意：无 api.php 前缀，https）
    jinyingApi: 'https://jyzyapi.com/provide/vod/at/json',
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

    /** 带超时的 fetch（返回 response） */
    async _fetchResponse(url, timeoutMs = 12000) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            return await fetch(this.getProxyUrl(url), { signal: controller.signal });
        } catch (error) {
            if (error && error.name === 'AbortError') {
                throw new Error('请求超时');
            }
            throw error;
        } finally {
            clearTimeout(timer);
        }
    },

    /** 获取文本内容并统一处理异常（带超时、重试、反爬检测） */
    async _fetchText(url, errorLabel, retries = 2) {
        let lastError;
        for (let i = 0; i <= retries; i++) {
            try {
                const response = await this._fetchResponse(url);
                if (!response.ok) {
                    throw new Error(`${errorLabel} 请求失败 (${response.status} ${response.statusText})`);
                }

                const text = await response.text();
                if (!text || !text.trim()) {
                    throw new Error(`${errorLabel} 返回空内容`);
                }

                // 检测反爬/验证码墙
                if (text.includes('系统安全验证') || text.includes('请输入验证码')) {
                    throw new Error(`${errorLabel} 被反爬拦截（需验证码）`);
                }

                return text;
            } catch (error) {
                lastError = error;
                // 反爬拦截重试无意义，直接抛出
                if (error instanceof Error && error.message.includes('被反爬拦截')) {
                    throw error;
                }
                // 网络/超时错误短暂等待后重试
                if (i < retries) {
                    await new Promise(r => setTimeout(r, 400 * (i + 1)));
                }
            }
        }
        throw new Error(`${errorLabel} 请求失败: ${lastError ? lastError.message : '网络异常'}`);
    },

    /**
     * ========== 获取视频列表 ==========
     * 优先使用JSON接口获取列表数据
     */
    async getVodList(type = '', page = 1, limit = 24) {
        try {
            let url = `${this.jsonApi}/?ac=list&t=${encodeURIComponent(type)}&pg=${page}&pagesize=${limit}`;
            const text = await this._fetchText(url, '获取视频列表');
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
     * @param {string} source - 数据源: 'aosikazy' | 'hongniu' | 'baofeng' | 'xingba' | 'haohua' | 'jipin'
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
        
        if (source === 'jipin') {
            return this._searchJipin(keyword, page);
        }
        
        if (source === 'fanqie') {
            return this._searchFanqie(keyword, page);
        }
        
        if (source === 'tianya') {
            return this._searchTianya(keyword, page);
        }

        if (source === 'ruyi') {
            return this._searchRuyi(keyword, page);
        }

        if (source === 'naixiang') {
            return this._searchNaixiang(keyword, page);
        }

        if (source === 'xiangjiao') {
            return this._searchXiangjiao(keyword, page);
        }

        if (source === 'feifan') {
            return this._searchFeifan(keyword, page);
        }

        if (source === 'jinying') {
            return this._searchJinying(keyword, page);
        }
        
        // 奥斯卡资源搜索
        try {
            let url = `${this.siteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const html = await this._fetchText(url, '奥斯卡资源搜索');
            return this._parseSearchPage(html, keyword);
        } catch (error) {
            console.error('搜索失败，尝试JSON接口:', error);
            try {
                let url = `${this.jsonApi}/?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
                const text = await this._fetchText(url, '搜索备用接口');
                return this._parseJson(text);
            } catch (e2) {
                throw error;
            }
        }
    },
    
    /**
     * 红牛资源搜索（JSON接口，含海报图与翻页）
     */
    async _searchHongniu(keyword, page = 1) {
        try {
            let url = `${this.hongniuJsonApi}?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
            const text = await this._fetchText(url, '红牛资源搜索');
            return this._parseJsonList(text, '红牛资源', page);
        } catch (error) {
            console.error('红牛资源搜索失败:', error);
            throw error;
        }
    },

    /**
     * 非凡资源搜索（JSON接口）
     */
    async _searchFeifan(keyword, page = 1) {
        try {
            let url = `${this.feifanApi}?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
            const text = await this._fetchText(url, '非凡资源搜索');
            return this._parseJsonList(text, '非凡资源', page);
        } catch (error) {
            console.error('非凡资源搜索失败:', error);
            throw error;
        }
    },

    /**
     * 金鹰资源搜索（JSON接口）
     */
    async _searchJinying(keyword, page = 1) {
        try {
            let url = `${this.jinyingApi}?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
            const text = await this._fetchText(url, '金鹰资源搜索');
            return this._parseJsonList(text, '金鹰资源', page);
        } catch (error) {
            console.error('金鹰资源搜索失败:', error);
            throw error;
        }
    },

    /** 通用解析 MacCMS JSON 列表接口 */
    _parseJsonList(text, source, page = 1) {
        const data = typeof text === 'string' ? this._parseJson(text) : text;
        const list = Array.isArray(data && data.list) ? data.list : [];
        const total = data && (typeof data.total === 'number' ? data.total : parseInt(data.total, 10) || 0);
        const pagecount = data && (typeof data.pagecount === 'number' ? data.pagecount : parseInt(data.pagecount, 10) || 1);
        return {
            list,
            total: total || list.length,
            pagecount: Math.max(pagecount, 1),
            page: data && data.page ? parseInt(data.page, 10) || page : page,
            source
        };
    },

    /** 解析红牛资源搜索结果 */
    _parseHongniuSearchPage(html, keyword, page = 1) {
        const list = [];
        // 结构: <span class="xing_vb4"><a href=".../detail/id/XXXX.html">标题 <em>badge</em></a></span><span class="xing_vb5">类型</span><span class="xing_vb7">时间</span>
        const itemRegex = /<span class="xing_vb4">\s*<a[^>]*href="([^"]*\/detail\/id\/([^"?\.]+)\.html[^"]*)"[^>]*>([\s\S]*?)<\/a>\s*<\/span>\s*<span class="xing_vb5">([\s\S]*?)<\/span>\s*<span class="xing_vb7[^"]*">([\s\S]*?)<\/span>/g;
        let m;

        while ((m = itemRegex.exec(html)) !== null) {
            const id = m[2];
            const titleHtml = m[3] || '';
            const type = this._stripHtml(m[4]).trim();
            const date = this._stripHtml(m[5]).trim();

            // 提取 <em> 内的状态角标（如 [全集完结]），并从标题中剔除
            let badge = '';
            const emMatch = titleHtml.match(/<em[^>]*>([\s\S]*?)<\/em>/i);
            if (emMatch) badge = this._stripHtml(emMatch[1]).trim();
            const title = this._stripHtml(titleHtml.replace(/<em[^>]*>[\s\S]*?<\/em>/gi, '')).trim();

            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: type,
                    vod_year: date ? date.substring(0, 4) : '',
                    vod_time: date,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: badge || type
                });
            }
        }

        let total = list.length;
        const totalMatch = html.match(/共(\d+)条数据/);
        if (totalMatch) {
            total = parseInt(totalMatch[1], 10);
        }

        let pagecount = 1;
        const pageMatch = html.match(/当前\d+\/(\d+)页/);
        if (pageMatch) {
            pagecount = parseInt(pageMatch[1], 10);
        }
        const dtMatch = html.match(/data-total="(\d+)"/);
        if (dtMatch) {
            pagecount = Math.max(pagecount, parseInt(dtMatch[1], 10));
        }

        return {
            list,
            total,
            pagecount: Math.max(pagecount, 1),
            page,
            keyword
        };
    },
    
    /**
     * 暴风影视搜索
     */
    async _searchBaofeng(keyword, page = 1) {
        try {
            let url = `${this.baofengApi}/?ac=list&wd=${encodeURIComponent(keyword)}&pg=${page}&limit=50`;
            const text = await this._fetchText(url, '暴风影视搜索');
            return this._parseBaofengList(text);
        } catch (error) {
            console.error('暴风影视搜索失败:', error);
            throw error;
        }
    },
    
    /** 解析暴风影视搜索结果 */
    _parseBaofengList(text) {
        const data = typeof text === 'string' ? this._parseJson(text) : text;
        const list = Array.isArray(data && data.list) ? data.list : [];

        return {
            list,
            total: data && typeof data.total === 'number' ? data.total : list.length,
            pagecount: data && typeof data.pagecount === 'number' ? data.pagecount : 1,
            page: data && typeof data.page === 'number' ? data.page : 1,
            limit: data && typeof data.limit === 'number' ? data.limit : list.length
        };
    },
    
    /**
     * 杏吧资源搜索（JSON接口，支持 wd 搜索）
     */
    async _searchXingba(keyword, page = 1) {
        try {
            let url = `${this.xingbaJsonApi}?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
            const text = await this._fetchText(url, '杏吧资源搜索');
            return this._parseJsonList(text, '杏吧资源', page);
        } catch (error) {
            console.error('杏吧资源搜索失败:', error);
            throw error;
        }
    },

    /** 解析杏吧资源搜索结果 */
    _parseXingbaSearchPage(html, keyword) {
        const list = [];
        const anchorRegex = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
        let anchorMatch;

        while ((anchorMatch = anchorRegex.exec(html)) !== null) {
            const anchorHtml = anchorMatch[0];
            if (!/class=["'][^"']*row[^"']*["']/i.test(anchorHtml)) {
                continue;
            }

            const hrefMatch = anchorHtml.match(/href="([^"]*\/detail\/id\/(\d+)\.html)"/i);
            if (!hrefMatch) continue;

            const block = anchorMatch[1] || '';
            const liMatches = [...block.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
            const title = this._stripHtml(liMatches[0]?.[1] || '');
            const type = this._stripHtml(liMatches[1]?.[1] || '');
            const date = this._stripHtml(liMatches[2]?.[1] || '');
            const id = hrefMatch[2];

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

        let pagecount = 1;
        const pageMatches = [...html.matchAll(/\/search\/page\/(\d+)\//g)];
        if (pageMatches.length) {
            pagecount = Math.max(...pageMatches.map(m => parseInt(m[1], 10)).filter(Boolean));
        }

        return {
            list,
            total: list.length,
            pagecount: Math.max(pagecount, 1),
            page: 1,
            keyword
        };
    },
    
    /**
     * 豪华资源搜索
     */
    async _searchHaohua(keyword, page = 1) {
        try {
            let url = `${this.haohuaSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html?ac=detail`;
            const html = await this._fetchText(url, '豪华资源搜索');
            return this._parseHaohuaSearchPage(html, keyword);
        } catch (error) {
            console.error('豪华资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 新极品资源搜索
     */
    async _searchJipin(keyword, page = 1) {
        try {
            let url = `${this.jipinSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const html = await this._fetchText(url, '新极品资源搜索');
            return this._parseJipinSearchPage(html, keyword, page);
        } catch (error) {
            console.error('新极品资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 番茄资源搜索（JSON接口，支持 wd 搜索）
     */
    async _searchFanqie(keyword, page = 1) {
        try {
            let url = `${this.fanqieJsonApi}?ac=detail&wd=${encodeURIComponent(keyword)}&pg=${page}`;
            const text = await this._fetchText(url, '番茄资源搜索');
            return this._parseJsonList(text, '番茄资源', page);
        } catch (error) {
            console.error('番茄资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 奶香香资源搜索
     */
    async _searchNaixiang(keyword, page = 1) {
        try {
            let url = `${this.naixiangSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const html = await this._fetchText(url, '奶香香资源搜索');
            return this._parseNaixiangSearchPage(html, keyword);
        } catch (error) {
            console.error('奶香香资源搜索失败:', error);
            throw error;
        }
    },

    /** 解析奶香香资源搜索结果 */
    _parseNaixiangSearchPage(html, keyword) {
        const list = [];
        const ulMatch = html.match(/<ul[^>]*class="videoContent"[^>]*>([\s\S]*?)<\/ul>/i);
        const content = ulMatch ? ulMatch[1] : html;
        const liRegex = /<li>([\s\S]*?)<\/li>/gi;
        let liMatch;

        while ((liMatch = liRegex.exec(content)) !== null) {
            const block = liMatch[1];
            const nameMatch = block.match(/<a[^>]*class="videoName"[^>]*href="([^"]*\/detail\/id\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/i);
            if (!nameMatch) continue;

            const id = nameMatch[2];
            const title = this._stripHtml(nameMatch[3] || '');
            const category = this._stripHtml((block.match(/<span[^>]*class="category"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
            const time = this._stripHtml((block.match(/<span[^>]*class="time"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');

            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: category,
                    vod_year: time ? time.substring(0, 4) : '',
                    vod_time: time,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: category
                });
            }
        }

        let total = list.length;
        const totalMatch = html.match(/共(\d+)条数据/i);
        if (totalMatch) total = parseInt(totalMatch[1], 10);

        let pagecount = 1;
        const pageMatch = html.match(/当前\d+\/(\d+)页/i);
        if (pageMatch) pagecount = parseInt(pageMatch[1], 10);

        return {
            list,
            total,
            pagecount: Math.max(pagecount, 1),
            page: 1,
            keyword
        };
    },

    /**
     * 香蕉资源网搜索
     */
    async _searchXiangjiao(keyword, page = 1) {
        try {
            let url = `${this.xiangjiaoSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const html = await this._fetchText(url, '香蕉资源网搜索');
            return this._parseXiangjiaoSearchPage(html, keyword);
        } catch (error) {
            console.error('香蕉资源网搜索失败:', error);
            throw error;
        }
    },

    /** 解析香蕉资源网搜索结果 */
    _parseXiangjiaoSearchPage(html, keyword) {
        const list = [];
        const liRegex = /<li class="clearfix">([\s\S]*?)<\/li>/gi;
        let liMatch;

        while ((liMatch = liRegex.exec(html)) !== null) {
            const block = liMatch[1];
            const nameMatch = block.match(/<a href="([^"]*\/detail\/id\/(\d+)\.html)"[^>]*title="([^"]*)"/i);
            if (!nameMatch) continue;

            const id = nameMatch[2];
            const title = this._stripHtml(nameMatch[3] || '');
            const typeMatch = block.match(/<span class="type">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
            const type = typeMatch ? this._stripHtml(typeMatch[1]) : '';
            const timeMatch = block.match(/<span class="time">([\s\S]*?)<\/span>/i);
            const time = timeMatch ? this._stripHtml(timeMatch[1]) : '';

            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: type,
                    vod_year: time ? time.substring(0, 4) : '',
                    vod_time: time,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: type
                });
            }
        }

        let pagecount = 1;
        const pageMatches = [...html.matchAll(/\/search\/page\/(\d+)\/wd\//g)];
        if (pageMatches.length) {
            pagecount = Math.max(...pageMatches.map(m => parseInt(m[1], 10)).filter(Boolean));
        }

        return {
            list,
            total: list.length,
            pagecount: Math.max(pagecount, 1),
            page: 1,
            keyword
        };
    },

    /**
     * 如意资源搜索
     */
    async _searchRuyi(keyword, page = 1) {
        try {
            let url = `${this.ruyiSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const html = await this._fetchText(url, '如意资源搜索');
            return this._parseRuyiSearchPage(html, keyword);
        } catch (error) {
            console.error('如意资源搜索失败:', error);
            throw error;
        }
    },

    /** 解析如意资源搜索结果 */
    _parseRuyiSearchPage(html, keyword) {
        const list = [];
        const ulMatch = html.match(/<ul[^>]*class="videoContent"[^>]*>([\s\S]*?)<\/ul>/i);
        const content = ulMatch ? ulMatch[1] : html;
        const liRegex = /<li>([\s\S]*?)<\/li>/gi;
        let liMatch;

        while ((liMatch = liRegex.exec(content)) !== null) {
            const block = liMatch[1];
            const nameMatch = block.match(/<a[^>]*class="videoName"[^>]*href="([^"']*\/detail\/id\/(\d+)\.html)"[^>]*>([\s\S]*?)<\/a>/i);
            if (!nameMatch) continue;

            const id = nameMatch[2];
            const title = this._stripHtml(nameMatch[3] || '');
            const region = this._stripHtml((block.match(/<span[^>]*class="region"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
            const category = this._stripHtml((block.match(/<span[^>]*class="category[^"']*"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
            const time = this._stripHtml((block.match(/<span[^>]*class="time1"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');

            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: category || region,
                    vod_year: time ? time.substring(0, 4) : '',
                    vod_time: time,
                    vod_pic: '',
                    vod_score: '',
                    vod_remarks: category || region
                });
            }
        }

        let total = list.length;
        const totalMatch = html.match(/共(\d+)条数据/i);
        if (totalMatch) total = parseInt(totalMatch[1], 10);

        let pagecount = 1;
        const pageMatch = html.match(/当前\d+\/(\d+)页/i);
        if (pageMatch) pagecount = parseInt(pageMatch[1], 10);

        return {
            list,
            total,
            pagecount: Math.max(pagecount, 1),
            page: 1,
            keyword
        };
    },

    /**
     * 如意资源详情
     */
    async _getRuyiDetail(id) {
        try {
            let url = `${this.ruyiSiteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseRuyiDetailPage(html, id);
        } catch (error) {
            console.error('获取如意资源详情失败:', error);
            throw error;
        }
    },

    /** 解析如意资源详情页面 */
    _parseRuyiDetailPage(html, id) {
        let title = '未知';
        const titleMatch = html.match(/<p[^>]*>\s*片名：([\s\S]*?)<\/p>/i);
        if (titleMatch) {
            title = this._stripHtml(titleMatch[1]);
        } else {
            const htmlTitleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
            if (htmlTitleMatch) {
                title = this._stripHtml(htmlTitleMatch[1]).split('-')[0].trim();
            }
        }

        let pic = '';
        const picMatch = html.match(/<div[^>]*class="left"[^>]*>\s*<img[^>]*src="([^"]+)"/i) || html.match(/<img[^>]*src="([^"]+)"/i);
        if (picMatch) pic = picMatch[1];
        if (pic && !pic.startsWith('http')) pic = this.getImageUrl(pic, 'ruyi');

        let type = '';
        let year = '';
        let actor = '';
        let area = '';
        let lang = '';
        let director = '';
        let desc = '';

        const typeMatch = html.match(/<p[^>]*>\s*类型：([\s\S]*?)<\/p>/i);
        if (typeMatch) type = this._stripHtml(typeMatch[1]);

        const yearMatch = html.match(/<p[^>]*>\s*年代：([\s\S]*?)<\/p>/i);
        if (yearMatch) year = this._stripHtml(yearMatch[1]);

        const actorMatch = html.match(/<p[^>]*>\s*演员：([\s\S]*?)<\/p>/i);
        if (actorMatch) actor = this._stripHtml(actorMatch[1]);

        const areaMatch = html.match(/<p[^>]*>\s*地区：([\s\S]*?)<\/p>/i);
        if (areaMatch) area = this._stripHtml(areaMatch[1]);

        const langMatch = html.match(/<p[^>]*>\s*语言：([\s\S]*?)<\/p>/i);
        if (langMatch) lang = this._stripHtml(langMatch[1]);

        const directorMatch = html.match(/<p[^>]*>\s*导演：([\s\S]*?)<\/p>/i);
        if (directorMatch) director = this._stripHtml(directorMatch[1]);

        const descMatch = html.match(/<div[^>]*class="vod_content"[^>]*>([\s\S]*?)<\/div>/i);
        if (descMatch) desc = this._stripHtml(descMatch[1]);

        const playLinks = [];
        const playlistBlocks = html.matchAll(/<div[^>]*class="playlist[^"']*"[^>]*>([\s\S]*?)<\/div>/gi);
        for (const block of playlistBlocks) {
            const content = block[1] || '';
            const valueRegex = /value="([^"]+)"/gi;
            let valueMatch;
            while ((valueMatch = valueRegex.exec(content)) !== null) {
                const parts = valueMatch[1].split('$');
                if (parts.length >= 2) {
                    const name = parts[0].trim();
                    const url = parts[1].trim();
                    if (url) playLinks.push(`${name}$${url}`);
                }
            }
        }

        if (playLinks.length === 0) {
            const fallbackMatches = html.matchAll(/value="([^"]+)"/gi);
            for (const match of fallbackMatches) {
                const parts = match[1].split('$');
                if (parts.length >= 2) {
                    const name = parts[0].trim();
                    const url = parts[1].trim();
                    if (url) playLinks.push(`${name}$${url}`);
                }
            }
        }

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year,
                vod_actor: actor,
                vod_director: director,
                vod_content: desc,
                vod_play_url: playLinks.join('#'),
                vod_play_from: '如意资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: area,
                vod_lang: lang
            }]
        };
    },

    /**
     * 解析番茄资源搜索页面
     * 格式: <div class="video-item"><span class="col-name"><a href="/index.php/vod/detail/id/107936.html" title="标题">标题</a></span><span class="col-type">类型</span><span class="col-action"><a href="/index.php/vod/detail/id/107936.html">点击进入</a></span><span class="col-time">2026-07-26</span></div>
     */
    _parseFanqieSearchPage(html, keyword) {
        const list = [];
        
        // 宽松匹配: 匹配每个video-item中的关键字段
        const itemRegex = /<div[^>]*class="video-item"[^>]*>([\s\S]*?)<\/div>\s*(?=<div[^>]*class="video-item"|$)/g;
        let itemMatch;
        
        while ((itemMatch = itemRegex.exec(html)) !== null) {
            const block = itemMatch[1];
            
            // 提取ID和标题: <a href="/index.php/vod/detail/id/107936.html" title="标题">
            const linkMatch = block.match(/<a[^>]*href="([^"]*\/detail\/id\/(\d+)\.html)"[^>]*title="([^"]*)"[^>]*>/);
            if (!linkMatch) continue;
            
            const id = linkMatch[2];
            const title = this._stripHtml(linkMatch[3]);
            
            // 提取类型: <span class="col-type">xxx</span>
            let type = '';
            const typeMatch = block.match(/<span[^>]*class="col-type"[^>]*>([\s\S]*?)<\/span>/);
            if (typeMatch) type = this._stripHtml(typeMatch[1]);
            
            // 提取时间: <span class="col-time">xxx</span>
            let date = '';
            const timeMatch = block.match(/<span[^>]*class="col-time"[^>]*>([\s\S]*?)<\/span>/);
            if (timeMatch) date = this._stripHtml(timeMatch[1]);
            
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
        
        return {
            list: list,
            total: list.length,
            pagecount: 1
        };
    },
    
    /**
     * 天涯资源搜索
     */
    async _searchTianya(keyword, page = 1) {
        try {
            let url = `${this.tianyaSiteUrl}/index.php/vod/search/page/${page}/wd/${encodeURIComponent(keyword)}.html`;
            const html = await this._fetchText(url, '天涯资源搜索');
            return this._parseTianyaSearchPage(html, keyword, page);
        } catch (error) {
            console.error('天涯资源搜索失败:', error);
            throw error;
        }
    },
    
    /**
     * 解析天涯资源搜索页面
     * 格式: <a class="movie-card" data-name="标题" href="/index.php/vod/detail/id/67502.html"><div class="card-media"><img data-src="xxx"></div><div class="card-info"><div class="movie-name"><span>标题</span><span class="movie-category">类型</span></div><div class="episode-status">更新状态</div><div class="update-time">时间</div></div></a>
     */
    _parseTianyaSearchPage(html, keyword, page) {
        const list = [];
        
        // 两步匹配：先找 movie-grid 容器，再找每个 movie-card
        const gridMatch = html.match(/<div[^>]*class="movie-grid"[^>]*id="movieGrid"[^>]*>([\s\S]*?)<\/div>\s*<div[^>]*class="pagination"/);
        
        let contentBlock = html; // 默认搜索全页面
        let containerFound = false;
        
        if (gridMatch) {
            contentBlock = gridMatch[1];
            containerFound = true;
        }
        
        console.log('[天涯] 容器匹配:', containerFound, '内容长度:', contentBlock.length);
        
        // 宽泛匹配：找所有 movie-card 链接，兼容 href 和 class 的顺序变化
        const cardRegex = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
        let cardMatch;
        
        while ((cardMatch = cardRegex.exec(contentBlock)) !== null) {
            const anchorHtml = cardMatch[0];
            if (!anchorHtml.includes('movie-card')) {
                continue;
            }

            const hrefMatch = anchorHtml.match(/href="([^"]+)"/i);
            const idMatch = hrefMatch && hrefMatch[1].match(/\/detail\/id\/([^/]+)\.html/i);
            const id = idMatch ? idMatch[1] : '';
            const block = anchorHtml;

            let title = '';
            const dnMatch = anchorHtml.match(/data-name="([^"]+)"/i);
            if (dnMatch) {
                title = this._stripHtml(dnMatch[1]);
            }
            if (!title) {
                const spanMatch = block.match(/<span[^>]*>([^<]+)<\/span>/i);
                if (spanMatch) title = this._stripHtml(spanMatch[1]);
            }

            let pic = '';
            const imgMatch = block.match(/<img[^>]*data-src="([^"]+)"/i) || block.match(/<img[^>]*src="([^"]+)"/i);
            if (imgMatch) pic = imgMatch[1];

            let type = '';
            const catMatch = block.match(/<span[^>]*class="movie-category"[^>]*>([\s\S]*?)<\/span>/i);
            if (catMatch) type = this._stripHtml(catMatch[1]);

            let date = '';
            const timeMatch = block.match(/<div[^>]*class="update-time"[^>]*>([\s\S]*?)<\/div>/i);
            if (timeMatch) {
                date = this._stripHtml(timeMatch[1]).replace(/\s+/g, ' ').trim();
            }

            let badge = '';
            const statusMatch = block.match(/<div[^>]*class="episode-status"[^>]*>([\s\S]*?)<\/div>/i);
            if (statusMatch) badge = this._stripHtml(statusMatch[1]).replace(/\s+/g, ' ').trim();
            const hotMatch = block.match(/<div[^>]*class="card-badge"[^>]*>([\s\S]*?)<\/div>/i);
            if (hotMatch) badge = badge || this._stripHtml(hotMatch[1]).trim();

            if (id && title) {
                list.push({
                    vod_id: id,
                    vod_name: title,
                    type_name: type,
                    vod_year: date ? date.substring(0, 4) : '',
                    vod_time: date,
                    vod_pic: pic,
                    vod_score: '',
                    vod_remarks: badge || type
                });
            }
        }

        console.log('[天涯] 匹配movie-card:', list.length, '有效条目:', list.length);
        
        // 提取分页信息
        let pagecount = 1;
        const pageRegex = /<a[^>]*class="page_link"[^>]*href="[^"]*\/search\/page\/(\d+)\/[^"]*"[^>]*>(\d+)<\/a>/g;
        let pageMatch;
        while ((pageMatch = pageRegex.exec(html)) !== null) {
            const num = parseInt(pageMatch[2]);
            if (num > pagecount) pagecount = num;
        }
        // 当前页从 class="page_link current" 提取
        const currentMatch = html.match(/<a[^>]*class="page_link current"[^>]*>(\d+)<\/a>/);
        if (currentMatch) {
            const num = parseInt(currentMatch[1]);
            if (num > pagecount) pagecount = num;
        }

        return {
            list: list,
            total: list.length,
            pagecount: Math.max(pagecount, 1)
        };
    },

    /**
     * 获取天涯资源详情
     */
    async _getTianyaDetail(id) {
        try {
            let url = `${this.tianyaSiteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseTianyaDetailPage(html, id);
        } catch (error) {
            console.error('获取天涯资源详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 解析天涯资源详情页面
     * 标题: .movie-title
     * 图片: .poster-img data-src
     * 元数据: .info-item .info-label + .info-value
     * 播放地址: .ep-link 直接链接m3u8 或 .episode-btn href
     */
    _parseTianyaDetailPage(html, id) {
        // 提取标题: <div class="movie-title">xxx</div>
        let title = '未知';
        const titleMatch = html.match(/<div[^>]*class="movie-title"[^>]*>([\s\S]*?)<\/div>/i);
        if (titleMatch) title = this._stripHtml(titleMatch[1]);
        
        // 提取图片: .poster-img data-src
        let pic = '';
        const imgMatch = html.match(/<img[^>]*class="poster-img[^"]*"[^>]*data-src="([^"]+)"/i) || html.match(/<img[^>]*class="poster-img[^"]*"[^>]*src="([^"]+)"/i);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取元数据: .info-item
        let type = '', year = '', actor = '', area = '', lang = '';
        const infoRegex = /<div[^>]*class="info-item"[^>]*>([\s\S]*?)<\/div>/gi;
        let infoMatch;
        while ((infoMatch = infoRegex.exec(html)) !== null) {
            const block = infoMatch[1];
            const labelMatch = block.match(/<span[^>]*class="info-label"[^>]*>([^<]*)<\/span>/i);
            const valueMatch = block.match(/<span[^>]*class="info-value"[^>]*>([\s\S]*?)<\/span>/i);
            if (!labelMatch || !valueMatch) continue;
            
            const label = this._stripHtml(labelMatch[1]).trim();
            const value = this._stripHtml(valueMatch[1]).trim();
            
            if (label === '类型') type = value;
            else if (label === '年份') year = value;
            else if (label === '演员') actor = value;
            else if (label === '地区') area = value;
            else if (label === '语言') lang = value;
        }
        
        // 提取简介: .desc-text
        let desc = '';
        const descMatch = html.match(/<div[^>]*class="desc-text"[^>]*>([\s\S]*?)<\/div>/i);
        if (descMatch) desc = this._stripHtml(descMatch[1]).trim();
        
        const playLinks = [];
        const addPlayLink = (name, url) => {
            if (!url) return;
            const cleanUrl = url.trim();
            if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) {
                playLinks.push(`${name}$${cleanUrl}`);
            }
        };

        const rowRegex = /<tr\b[^>]*data-name="([^"]*)"[^>]*>([\s\S]*?)<\/tr>/gi;
        let rowMatch;
        while ((rowMatch = rowRegex.exec(html)) !== null) {
            const rowHtml = rowMatch[2] || '';
            const nameMatch = rowHtml.match(/<td[^>]*class="ep-num"[^>]*>([\s\S]*?)<\/td>/i);
            const rowName = this._stripHtml(nameMatch ? nameMatch[1] : rowMatch[1] || '').trim();
            const name = rowName || `第${playLinks.length + 1}集`;
            const anchorRegex = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
            let anchorMatch;
            while ((anchorMatch = anchorRegex.exec(rowHtml)) !== null) {
                const anchorHtml = anchorMatch[0];
                const anchorText = this._stripHtml(anchorMatch[1] || '').trim();
                const hrefMatch = anchorHtml.match(/href="([^"]*)"/i);
                const href = hrefMatch ? hrefMatch[1].trim() : '';
                const isEpisodeLink = /class=["'][^"']*(ep-link|episode-btn)[^"']*["']/i.test(anchorHtml);
                if (!isEpisodeLink) continue;

                if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
                    addPlayLink(name, href);
                } else if (anchorText && (anchorText.startsWith('http://') || anchorText.startsWith('https://'))) {
                    addPlayLink(name, anchorText);
                } else if (href) {
                    const fullUrl = href.startsWith('http') ? href : `${this.tianyaSiteUrl}${href}`;
                    addPlayLink(name, fullUrl);
                }
            }
        }

        if (playLinks.length === 0) {
            const anchorRegex = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
            let anchorMatch;
            while ((anchorMatch = anchorRegex.exec(html)) !== null) {
                const anchorHtml = anchorMatch[0];
                const anchorText = this._stripHtml(anchorMatch[1] || '').trim();
                const hrefMatch = anchorHtml.match(/href="([^"]*)"/i);
                const href = hrefMatch ? hrefMatch[1].trim() : '';
                const isEpisodeLink = /class=["'][^"']*(ep-link|episode-btn)[^"']*["']/i.test(anchorHtml);
                if (!isEpisodeLink) continue;

                if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
                    addPlayLink(`第${playLinks.length + 1}集`, href);
                } else if (anchorText && (anchorText.startsWith('http://') || anchorText.startsWith('https://'))) {
                    addPlayLink(`第${playLinks.length + 1}集`, anchorText);
                } else if (href) {
                    const fullUrl = href.startsWith('http') ? href : `${this.tianyaSiteUrl}${href}`;
                    addPlayLink(`第${playLinks.length + 1}集`, fullUrl);
                }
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
                vod_director: '',
                vod_content: desc,
                vod_play_url: vodPlayUrl,
                vod_play_from: '天涯资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: area,
                vod_lang: lang
            }]
        };
    },

    /**
     * 解析新极品资源搜索页面
     * 格式: <li><a class="videoName" href="/index.php/vod/detail/id/1050.html">标题</a><span class="region"></span><span class="category">类别</span><a href="/index.php/vod/detail/id/1050.html" class="address">点击进入</a><span class="time">时间</span></li>
     */
    _parseJipinSearchPage(html, keyword) {
        const list = [];
        
        // 先找到视频列表区域 <ul class="videoContent">
        const ulMatch = html.match(/<ul[^>]*class="videoContent"[^>]*>([\s\S]*?)<\/ul>/);
        if (!ulMatch) {
            console.warn('[新极品] 未找到videoContent列表区域');
            // 降级：用宽松模式匹配所有videoName链接
            const linkRegex = /<a[^>]*class="videoName"[^>]*href="\/index\.php\/vod\/detail\/id\/(\d+)\.html"[^>]*>([\s\S]*?)<\/a>/g;
            let match;
            while ((match = linkRegex.exec(html)) !== null) {
                const id = match[1];
                const title = this._stripHtml(match[2]);
                if (id && title) {
                    list.push({
                        vod_id: id,
                        vod_name: title,
                        type_name: '',
                        vod_year: '',
                        vod_time: '',
                        vod_pic: '',
                        vod_score: '',
                        vod_remarks: ''
                    });
                }
            }
            console.log('[新极品] 降级模式匹配到:', list.length, '条');
        } else {
            const listHtml = ulMatch[1];
            console.log('[新极品] 列表区域长度:', listHtml.length);
            
            // 匹配每个 <li> 块
            const liRegex = /<li>([\s\S]*?)<\/li>/g;
            let liMatch;
            while ((liMatch = liRegex.exec(listHtml)) !== null) {
                const liBlock = liMatch[1];
                
                // 提取 videoName 链接: <a class="videoName" href="/index.php/vod/detail/id/1050.html" target="_blank">标题</a>
                const nameMatch = liBlock.match(/<a[^>]*class="videoName"[^>]*href="\/index\.php\/vod\/detail\/id\/(\d+)\.html"[^>]*>([\s\S]*?)<\/a>/);
                if (!nameMatch) continue;
                
                const id = nameMatch[1];
                const title = this._stripHtml(nameMatch[2]);
                
                // 提取类型: <span class="category">xxx</span>
                let type = '';
                const catMatch = liBlock.match(/<span[^>]*class="category"[^>]*>([\s\S]*?)<\/span>/);
                if (catMatch) type = this._stripHtml(catMatch[1]);
                
                // 提取时间: <span class="time">xxx</span>
                let date = '';
                const timeMatch = liBlock.match(/<span[^>]*class="time"[^>]*>([\s\S]*?)<\/span>/);
                if (timeMatch) date = this._stripHtml(timeMatch[1]);
                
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
            console.log('[新极品] 主模式匹配到:', list.length, '条');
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
        const currentPageMatch = html.match(/<span[^>]*class="active"[^>]*>(\d+)<\/span>/);
        if (currentPageMatch) {
            const num = parseInt(currentPageMatch[1]);
            if (num > pagecount) pagecount = num;
        }
        
        // 从"共654条数据,当前2/22页"中提取总页数
        const totalPageMatch = html.match(/当前\d+\/(\d+)页/);
        if (totalPageMatch) {
            const num = parseInt(totalPageMatch[1]);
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
     * @param {string} source - 数据源: 'aosikazy' | 'hongniu' | 'baofeng' | 'xingba' | 'haohua' | 'jipin'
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
        
        if (source === 'jipin') {
            return this._getJipinDetail(id);
        }
        
        if (source === 'fanqie') {
            return this._getFanqieDetail(id);
        }
        
        if (source === 'tianya') {
            return this._getTianyaDetail(id);
        }

        if (source === 'ruyi') {
            return this._getRuyiDetail(id);
        }

        if (source === 'naixiang') {
            return this._getNaixiangDetail(id);
        }

        if (source === 'xiangjiao') {
            return this._getXiangjiaoDetail(id);
        }

        if (source === 'feifan') {
            return this._getFeifanDetail(id);
        }

        if (source === 'jinying') {
            return this._getJinyingDetail(id);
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
     * 获取红牛资源详情（JSON接口）
     */
    async _getHongniuDetail(id) {
        try {
            let url = `${this.hongniuJsonApi}?ac=detail&ids=${id}`;
            const text = await this._fetchText(url, '红牛资源详情');
            return this._parseJsonDetail(text, '红牛资源');
        } catch (error) {
            console.error('获取红牛资源详情失败:', error);
            throw error;
        }
    },

    /**
     * 获取非凡资源详情（JSON接口）
     */
    async _getFeifanDetail(id) {
        try {
            let url = `${this.feifanApi}?ac=detail&ids=${id}`;
            const text = await this._fetchText(url, '非凡资源详情');
            return this._parseJsonDetail(text, '非凡资源');
        } catch (error) {
            console.error('获取非凡资源详情失败:', error);
            throw error;
        }
    },

    /**
     * 获取金鹰资源详情（JSON接口）
     */
    async _getJinyingDetail(id) {
        try {
            let url = `${this.jinyingApi}?ac=detail&ids=${id}`;
            const text = await this._fetchText(url, '金鹰资源详情');
            return this._parseJsonDetail(text, '金鹰资源');
        } catch (error) {
            console.error('获取金鹰资源详情失败:', error);
            throw error;
        }
    },

    /** 通用解析 MacCMS JSON 详情接口 */
    _parseJsonDetail(text, source) {
        const data = typeof text === 'string' ? this._parseJson(text) : text;
        const list = Array.isArray(data && data.list) ? data.list : [];
        if (list.length === 0) return { list: [] };
        const vod = list[0];
        return {
            list: [{
                vod_id: vod.vod_id,
                vod_name: vod.vod_name,
                vod_pic: vod.vod_pic || '',
                type_name: vod.type_name || vod.vod_class || '',
                vod_year: vod.vod_year || '',
                vod_actor: vod.vod_actor || '',
                vod_director: vod.vod_director || '',
                vod_content: vod.vod_content || vod.vod_blurb || '',
                vod_play_url: vod.vod_play_url || '',
                vod_play_from: vod.vod_play_from || source,
                vod_score: vod.vod_score || '',
                vod_remarks: vod.vod_remarks || '',
                vod_area: vod.vod_area || '',
                vod_lang: vod.vod_lang || ''
            }]
        };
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
     * 获取杏吧资源详情（JSON接口）
     */
    async _getXingbaDetail(id) {
        try {
            let url = `${this.xingbaJsonApi}?ac=detail&ids=${id}`;
            const text = await this._fetchText(url, '杏吧资源详情');
            return this._parseJsonDetail(text, '杏吧资源');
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
     * 获取奶香香资源详情
     */
    async _getNaixiangDetail(id) {
        try {
            let url = `${this.naixiangSiteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseNaixiangDetailPage(html, id);
        } catch (error) {
            console.error('获取奶香香资源详情失败:', error);
            throw error;
        }
    },

    /** 解析奶香香资源详情页面 */
    _parseNaixiangDetailPage(html, id) {
        let title = '未知';
        const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
        if (titleMatch) {
            title = this._stripHtml(titleMatch[1]).split('-')[0].trim();
        }

        let pic = '';
        const imgMatch = html.match(/<div[^>]*class="left"[^>]*>[\s\S]*?<img[^>]*src="([^"]+)"/i) || html.match(/<img[^>]*src="([^"]+)"/i);
        if (imgMatch) pic = imgMatch[1];
        if (pic && !pic.startsWith('http')) pic = this.getImageUrl(pic, 'naixiang');

        let type = '';
        const typeMatch = html.match(/<p[^>]*>\s*类型：([\s\S]*?)<\/p>/i);
        if (typeMatch) type = this._stripHtml(typeMatch[1]);

        let year = '';
        const yearMatch = html.match(/<p[^>]*>\s*上映：([\s\S]*?)<\/p>/i) || html.match(/<p[^>]*>\s*上映日期：([\s\S]*?)<\/p>/i);
        if (yearMatch) year = this._stripHtml(yearMatch[1]).substring(0, 4);

        let desc = '';
        const descMatch = html.match(/<div[^>]*id="content"[^>]*>[\s\S]*?<div>([\s\S]*?)<\/div>/i) || html.match(/<div[^>]*class="vod_content"[^>]*>([\s\S]*?)<\/div>/i);
        if (descMatch) desc = this._stripHtml(descMatch[1]).trim();

        const playLinks = [];
        const copyTextRegex = /<a[^>]*class="copy_text"[^>]*>([\s\S]*?)<\/a>/gi;
        let copyMatch;
        while ((copyMatch = copyTextRegex.exec(html)) !== null) {
            const value = this._stripHtml(copyMatch[1]).trim();
            if (value && (value.includes('$') || value.includes('http'))) {
                const parts = value.split('$');
                const name = parts.length >= 2 ? parts[0].trim() : '第1集';
                const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
                if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                    const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                    playLinks.push(`${name}$${fullUrl}`);
                }
            }
        }

        if (playLinks.length === 0) {
            const plainUrlRegex = /https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*/gi;
            let match;
            while ((match = plainUrlRegex.exec(html)) !== null) {
                playLinks.push(`第${playLinks.length + 1}集$${match[0]}`);
            }
        }

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year,
                vod_actor: '',
                vod_director: '',
                vod_content: desc || title,
                vod_play_url: playLinks.join('#'),
                vod_play_from: '奶香香资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },

    /**
     * 获取香蕉资源网详情
     */
    async _getXiangjiaoDetail(id) {
        try {
            let url = `${this.xiangjiaoSiteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseXiangjiaoDetailPage(html, id);
        } catch (error) {
            console.error('获取香蕉资源网详情失败:', error);
            throw error;
        }
    },

    /** 解析香蕉资源网详情页面 */
    _parseXiangjiaoDetailPage(html, id) {
        let title = '未知';
        const titleMatch = html.match(/<h1[^>]*class="title"[^>]*>([\s\S]*?)<\/h1>/i);
        if (titleMatch) {
            title = this._stripHtml(titleMatch[1]).replace(/\s+\d+\.\d+$/, '').trim();
        }

        let pic = '';
        const imgMatch = html.match(/<img[^>]*class="img-responsive"[^>]*src="([^"]+)"/i);
        if (imgMatch) pic = imgMatch[1];
        if (pic && !pic.startsWith('http')) pic = this.getImageUrl(pic, 'xiangjiao');

        let type = '';
        const typeMatch = html.match(/<p class="data">[\s\S]*?<span class="text-muted">类型：<\/span>([\s\S]*?)<\/p>/i) || html.match(/<span class="text-muted">类型：<\/span>([\s\S]*?)<\/p>/i);
        if (typeMatch) type = this._stripHtml(typeMatch[1]);

        let desc = '';
        const descMatch = html.match(/<div class="stui-content__desc col-pd clearfix">([\s\S]*?)<\/div>/i);
        if (descMatch) desc = this._stripHtml(descMatch[1]).trim();

        const playLinks = [];
        const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
        let liMatch;
        while ((liMatch = liRegex.exec(html)) !== null) {
            const block = liMatch[1];
            const valueMatch = block.match(/value="([^"]+)"/i);
            if (valueMatch) {
                const value = valueMatch[1];
                const parts = value.split('$');
                const name = parts.length >= 2 ? parts[0].trim() : '第1集';
                const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
                if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                    const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                    playLinks.push(`${name}$${fullUrl}`);
                }
            }
        }

        if (playLinks.length === 0) {
            const copyTextMatch = html.match(/<a[^>]*class="copy_text"[^>]*>([\s\S]*?)<\/a>/i);
            if (copyTextMatch) {
                const value = this._stripHtml(copyTextMatch[1]).trim();
                const parts = value.split('$');
                const name = parts.length >= 2 ? parts[0].trim() : '第1集';
                const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
                if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                    const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                    playLinks.push(`${name}$${fullUrl}`);
                }
            }
        }

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: '',
                vod_actor: '',
                vod_director: '',
                vod_content: desc || title,
                vod_play_url: playLinks.join('#'),
                vod_play_from: '香蕉资源网',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },

    /**
     * 获取番茄资源详情（JSON接口）
     */
    async _getFanqieDetail(id) {
        try {
            let url = `${this.fanqieJsonApi}?ac=detail&ids=${id}`;
            const text = await this._fetchText(url, '番茄资源详情');
            return this._parseJsonDetail(text, '番茄资源');
        } catch (error) {
            console.error('获取番茄资源详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 解析番茄资源详情页面
     * 标题: .detail-info h1
     * 图片: .detail-poster img src
     * 分类/年份/更新: .detail-meta-item
     * 播放地址: .addr-text 内容格式 "第1集$https://..."
     */
    _parseFanqieDetailPage(html, id) {
        // 提取标题: <h1>标题</h1>
        let title = '未知';
        const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
        if (titleMatch) {
            title = this._stripHtml(titleMatch[1]);
        }
        
        // 提取图片: .detail-poster img src
        let pic = '';
        const imgMatch = html.match(/<div[^>]*class="detail-poster"[^>]*>[\s\S]*?<img[^>]*src="([^"]+)"/);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取分类、年份、更新时间: .detail-meta-item
        let type = '', year = '', updateTime = '';
        const metaItemRegex = /<div[^>]*class="detail-meta-item"[^>]*>[\s\S]*?<span[^>]*class="detail-meta-label"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*class="detail-meta-value"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<\/div>/g;
        let metaMatch;
        while ((metaMatch = metaItemRegex.exec(html)) !== null) {
            const label = this._stripHtml(metaMatch[1]);
            const value = this._stripHtml(metaMatch[2]);
            if (label.includes('分类')) {
                type = value;
            } else if (label.includes('年份')) {
                year = value;
            } else if (label.includes('更新')) {
                updateTime = value;
            }
        }
        
        // 提取简介: .detail-desc
        let desc = '';
        const descMatch = html.match(/<div[^>]*class="detail-desc"[^>]*>([\s\S]*?)<\/div>/);
        if (descMatch) {
            desc = this._stripHtml(descMatch[1]).trim();
        }
        
        // 提取播放地址: .addr-text 内容格式 "第1集$https://..."
        const playLinks = [];
        const addrRegex = /<span[^>]*class="addr-text[^"]*"[^>]*>([\s\S]*?)<\/span>/g;
        let addrMatch;
        while ((addrMatch = addrRegex.exec(html)) !== null) {
            const text = this._stripHtml(addrMatch[1]).trim();
            if (text) {
                const parts = text.split('$');
                const name = parts.length >= 2 ? parts[0].trim() : '高清';
                const url = parts.length >= 2 ? parts.slice(1).join('$').trim() : text.trim();
                if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                    const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                    playLinks.push(`${name}$${fullUrl}`);
                }
            }
        }
        
        // 备用: 直接查找m3u8链接
        if (playLinks.length === 0) {
            const m3u8Regex = /https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*/gi;
            let urlMatch;
            while ((urlMatch = m3u8Regex.exec(html)) !== null) {
                const url = urlMatch[0];
                playLinks.push(`高清$${url}`);
            }
        }
        
        const vodPlayUrl = playLinks.length > 0 ? playLinks.join('#') : '';

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: year || (updateTime ? updateTime.substring(0, 4) : ''),
                vod_actor: '',
                vod_director: '',
                vod_content: desc,
                vod_play_url: vodPlayUrl,
                vod_play_from: '番茄资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
    },
    
    /**
     * 获取新极品资源详情
     */
    async _getJipinDetail(id) {
        try {
            let url = `${this.jipinSiteUrl}/index.php/vod/detail/id/${id}.html`;
            const response = await fetch(this.getProxyUrl(url));
            const html = await response.text();
            return this._parseJipinDetailPage(html, id);
        } catch (error) {
            console.error('获取新极品资源详情失败:', error);
            throw error;
        }
    },
    
    /**
     * 解析新极品资源详情页面
     * 标题: 面包屑导航中
     * 图片: .people .left img.lazy src
     * 分类/片长/时间: .people .right p
     * 播放地址: .playlist li.text-style a.copy_text data-clipboard-text="HD$https://..."
     */
    _parseJipinDetailPage(html, id) {
        // 提取标题: 从面包屑导航中提取
        let title = '未知';
        const breadcrumbMatch = html.match(/<a[^>]*href="\/index\.php\/vod\/type\/id\/\d+\.html"[^>]*>([^<]+)<\/a>[\s\S]*?&raquo;[\s\S]*?([^<]+)<\/span>/);
        if (breadcrumbMatch) {
            title = this._stripHtml(breadcrumbMatch[2]);
        }
        // 备用: 从og:title提取
        if (title === '未知') {
            const ogTitleMatch = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/);
            if (ogTitleMatch) {
                title = ogTitleMatch[1].replace(' - 新极品资源站', '').trim();
            }
        }
        
        // 提取图片: <img class="lazy" src="xxx">
        let pic = '';
        const imgMatch = html.match(/<img[^>]*class="lazy"[^>]*src="([^"]+)"/);
        if (imgMatch) pic = imgMatch[1];
        
        // 提取分类、片长、更新时间: .people .right p
        let type = '', duration = '', updateTime = '';
        const pRegex = /<p>([\s\S]*?)<\/p>/g;
        let pMatch;
        while ((pMatch = pRegex.exec(html)) !== null) {
            const content = this._stripHtml(pMatch[1]);
            if (content.includes('分类：')) {
                type = content.replace('分类：', '').trim();
            } else if (content.includes('片长：')) {
                duration = content.replace('片长：', '').trim();
            } else if (content.includes('更新时间：')) {
                updateTime = content.replace('更新时间：', '').trim();
            }
        }
        
        // 提取播放地址: a.copy_text data-clipboard-text="HD$https://..."
        const playLinks = [];
        const copyTextRegex = /<a[^>]*class="copy_text"[^>]*data-clipboard-text="([^"]+)"/g;
        let copyMatch;
        while ((copyMatch = copyTextRegex.exec(html)) !== null) {
            const value = copyMatch[1];
            const parts = value.split('$');
            const name = parts.length >= 2 ? parts[0].trim() : '高清';
            const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
            if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                playLinks.push(`${name}$${fullUrl}`);
            }
        }
        
        // 备用: 直接查找m3u8链接
        if (playLinks.length === 0) {
            const m3u8Regex = /https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*/gi;
            let urlMatch;
            while ((urlMatch = m3u8Regex.exec(html)) !== null) {
                const url = urlMatch[0];
                playLinks.push(`高清$${url}`);
            }
        }
        
        const vodPlayUrl = playLinks.length > 0 ? playLinks.join('#') : '';

        return {
            list: [{
                vod_id: id,
                vod_name: title,
                vod_pic: pic,
                type_name: type,
                vod_year: updateTime ? updateTime.substring(0, 4) : '',
                vod_actor: '',
                vod_director: '',
                vod_content: '',
                vod_play_url: vodPlayUrl,
                vod_play_from: '新极品资源',
                vod_score: '',
                vod_remarks: type,
                vod_area: '',
                vod_lang: ''
            }]
        };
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
        
        // 提取播放地址 - 多种方式尝试
        const playLinks = [];
        
        // 方式1: 匹配 <a> 标签，支持单引号或双引号，title不限于"集"
        // 豪华资源站格式: <a title='第1集' href='https://...'>第1集</a> 或 <a title="第1集" href="https://...">第1集</a>
        const playLinkRegex1 = /<a[^>]*title=['"]([^'"]+)['"][^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/g;
        let playMatch;
        while ((playMatch = playLinkRegex1.exec(html)) !== null) {
            const episodeName = playMatch[1].trim();
            const url = playMatch[2].trim();
            if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                playLinks.push(`${episodeName}$${fullUrl}`);
            }
        }
        
        // 方式2: 如果方式1没找到，尝试匹配 href 在前 title 在后的格式
        if (playLinks.length === 0) {
            const playLinkRegex2 = /<a[^>]*href=['"]([^'"]+)['"][^>]*title=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/g;
            while ((playMatch = playLinkRegex2.exec(html)) !== null) {
                const url = playMatch[1].trim();
                const episodeName = playMatch[2].trim();
                if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//'))) {
                    const fullUrl = url.startsWith('//') ? 'https:' + url : url;
                    playLinks.push(`${episodeName}$${fullUrl}`);
                }
            }
        }
        
        // 方式3: 尝试匹配 input 中的播放地址 (类似奥斯卡格式)
        if (playLinks.length === 0) {
            const inputRegex = /<input[^>]*id="playId\d+"[^>]*value="([^"]+)"/g;
            let inputMatch;
            while ((inputMatch = inputRegex.exec(html)) !== null) {
                const value = inputMatch[1];
                const parts = value.split('$');
                const url = parts.length >= 2 ? parts[parts.length - 1].trim() : value.trim();
                if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                    const name = parts.length >= 2 ? parts[0].trim() : '第1集';
                    playLinks.push(`${name}$${url}`);
                }
            }
        }
        
        // 方式4: 直接从HTML中查找 m3u8 或 mp4 链接
        if (playLinks.length === 0) {
            const urlRegex = /https?:\/\/[^\s"'<>]+\.(m3u8|mp4|flv|ts)[^\s"'<>]*/gi;
            let urlMatch;
            while ((urlMatch = urlRegex.exec(html)) !== null) {
                const url = urlMatch[0];
                playLinks.push(`第${playLinks.length + 1}集$${url}`);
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
        
        // 提取播放地址: 兼容红牛详情页中的普通链接和带名称$链接的链接
        const playLinks = [];
        const playBlocks = html.match(/<div[^>]*class="vodplayinfo"[^>]*>([\s\S]*?)<\/div>/gi) || [];
        const candidateBlocks = playBlocks.length > 0 ? playBlocks : [html];
        let index = 0;

        candidateBlocks.forEach((blockHtml) => {
            const playLinkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let playMatch;
            while ((playMatch = playLinkRegex.exec(blockHtml)) !== null) {
                const url = playMatch[1];
                const text = this._stripHtml(playMatch[2] || '');
                if (!url || !(url.startsWith('http://') || url.startsWith('https://'))) {
                    continue;
                }

                let episodeName = `第${index + 1}集`;
                if (text.includes('$')) {
                    const parts = text.split('$');
                    episodeName = parts[0].trim() || episodeName;
                    const resolvedUrl = parts[1] ? parts[1].trim() : url;
                    if (resolvedUrl && (resolvedUrl.startsWith('http://') || resolvedUrl.startsWith('https://'))) {
                        playLinks.push(`${episodeName}$${resolvedUrl}`);
                        index += 1;
                        continue;
                    }
                }

                const defaultName = text && text.trim() ? text.trim() : episodeName;
                playLinks.push(`${defaultName}$${url}`);
                index += 1;
            }
        });
        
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
        if (source === 'jipin') domain = this.jipinImgDomain;
        if (source === 'fanqie') domain = this.fanqieImgDomain;
        if (source === 'tianya') domain = this.tianyaImgDomain;
        if (source === 'ruyi') domain = this.ruyiImgDomain;
        if (source === 'naixiang') domain = this.naixiangImgDomain;
        if (source === 'xiangjiao') domain = this.xiangjiaoImgDomain;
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