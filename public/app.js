document.addEventListener('DOMContentLoaded', () => {
    // تحديد العناصر
    const loginForm = document.getElementById('login-form');
    const loginScreen = document.getElementById('login-screen');
    const dbScreen = document.getElementById('dashboard-screen');
    const errorText = document.getElementById('login-error');
    
    const profileName = document.getElementById('profile-name');
    const profilePic = document.getElementById('profile-pic');
    
    const followersCount = document.getElementById('followers-count');
    const followingCount = document.getElementById('following-count');
    const loadFollowersBtn = document.getElementById('load-followers');
    const loadFollowingBtn = document.getElementById('load-following');
    const usersList = document.getElementById('users-list');
    const listTitle = document.getElementById('current-list-title');
    const emptyStateMsg = document.getElementById('empty-state-msg');
    const listCounter = document.getElementById('list-counter');
    const loadingIndicator = document.getElementById('loading-indicator');
    const loadingText = document.getElementById('loading-text');
    const loadingProgress = document.getElementById('loading-progress');
    const progressPercentage = document.getElementById('progress-percentage');
    
    const startBulkBtn = document.getElementById('start-bulk-unfollow');
    const stopBulkBtn = document.getElementById('stop-bulk-unfollow');
    const progressContainer = document.getElementById('progress-container');
    const progressText = document.getElementById('progress-text');
    const countdownText = document.getElementById('countdown-text');

    let currentUsers = [];
    let currentIndex = 0;
    let isUnfollowing = false;
    let listType = 'following';
    
    let renderQueue = [];
    let isRenderingFromQueue = false;
    let eventSource = null;

    // --- تسجيل الدخول ---
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const btn = document.getElementById('login-btn');
        
        btn.textContent = 'جاري الاتصال...';
        btn.disabled = true;
        errorText.textContent = '';

        try {
            const res = await fetch('http://localhost:4500/api/login', {
                method: 'POST',
                headers: {'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            
            if (data.success) {
                profileName.textContent = '@' + data.user.username;
                if(data.user.profile_pic_url) { profilePic.src = data.user.profile_pic_url; }
                
                loginScreen.classList.remove('active');
                dbScreen.classList.add('active');

                await loadFollowingFast();
            } else {
                errorText.textContent = data.error || 'خطأ في تسجيل الدخول';
                btn.textContent = 'تسجيل دخول';
                btn.disabled = false;
            }
        } catch (err) {
            errorText.textContent = 'لا يمكن الاتصال بالسيرفر. هل node server.js يعمل؟';
            btn.textContent = 'تسجيل دخول';
            btn.disabled = false;
        }
    });

    async function loadFollowingFast() {
        try {
            const res = await fetch('http://localhost:4500/api/following');
            const data = await res.json();
            if(data.success) { followingCount.textContent = data.count; }
            
            const res2 = await fetch('http://localhost:4500/api/followers');
            const data2 = await res2.json();
            if(data2.success) { followersCount.textContent = data2.count; }
        } catch(e) {}
    }

    // --- نظام سحب القوائم ---
    function startLiveStream(type) {
        if(isUnfollowing) return alert('يرجى إيقاف المعالجة أولاً.');
        
        if(eventSource) eventSource.close();
        
        currentUsers = [];
        renderQueue = [];
        currentIndex = 0;
        usersList.innerHTML = '';
        listType = type;
        
        const isFollowers = type === 'followers';
        listTitle.textContent = isFollowers ? 'قائمة المتابعين' : 'قائمة من تتابعهم';
        
        // تهيئة شريط التحميل (Progress Bar)
        let expectedTotal = parseInt(isFollowers ? followersCount.textContent : followingCount.textContent);
        if (isNaN(expectedTotal) || expectedTotal === 0) expectedTotal = 100; // قيمة افتراضية إذا لم يتم التحميل السريع
        loadingProgress.max = expectedTotal;
        loadingProgress.value = 0;
        progressPercentage.textContent = '0%';
        
        emptyStateMsg.classList.add('hidden');
        loadingIndicator.classList.add('active');
        loadingText.textContent = 'يتصل انستقرام... جاري إحضار القائمة';

        startBulkBtn.disabled = isFollowers;
        
        if (isFollowers) {
            loadFollowersBtn.classList.add('active');
            loadFollowingBtn.classList.remove('active');
        } else {
            loadFollowingBtn.classList.add('active');
            loadFollowersBtn.classList.remove('active');
        }

        eventSource = new EventSource(`http://localhost:4500/api/stream/${type}`);

        eventSource.onmessage = (event) => {
            const user = JSON.parse(event.data);
            
            // تحديث رسالة وشريط التحميل (بدلاً من إخفائها)
            loadingText.textContent = `جاري استخراج المتابعين بسرعة... تم تحميل (${currentUsers.length + 1}) مستخدم`;
            loadingProgress.value = currentUsers.length + 1;
            
            let pct = Math.min(100, Math.floor(((currentUsers.length + 1) / loadingProgress.max) * 100));
            progressPercentage.textContent = `${pct}%  -  (${currentUsers.length + 1} / ${loadingProgress.max})`;

            currentUsers.push(user);
            renderQueue.push(user);
            
            if(isFollowers) followersCount.textContent = currentUsers.length;
            else followingCount.textContent = currentUsers.length;
            
            listCounter.textContent = `مُحمّل: ${currentUsers.length}`;
            
            if(!isRenderingFromQueue) processRenderQueue();
        };

        eventSource.addEventListener('done', () => {
            loadingProgress.value = loadingProgress.max;
            progressPercentage.textContent = '100% (اكتمل)';
            
            // إخفاء مؤشر التحميل بعد ثانية واحدة لإعطاء شعور بالانتهاء
            setTimeout(() => { loadingIndicator.classList.remove('active'); }, 1500);
            
            listCounter.textContent = `✅ اكتمل التحميل: (${currentUsers.length}) مستخدم`;
            startBulkBtn.disabled = listType === 'followers' || currentUsers.length === 0;
            eventSource.close();
        });

        eventSource.addEventListener('error', (event) => {
            console.error('SSE Error:', event);
            loadingIndicator.classList.remove('active');
            if (typeof event.data === 'string' && event.data) {
                try {
                    const errData = JSON.parse(event.data);
                    listCounter.textContent = `⚠️ خطأ: ${errData.details || errData.message} - محمّل: ${currentUsers.length}`;
                } catch {
                    listCounter.textContent = `⚠️ خطأ اتصال - محمّل: ${currentUsers.length}`;
                }
            } else {
                listCounter.textContent = `⚠️ توقف التحميل عند (${currentUsers.length}) مستخدم (حد أو خطأ)`;
            }
            startBulkBtn.disabled = listType === 'followers' || currentUsers.length === 0;
            eventSource.close();
        });

        // Timeout fallback 5 minutes
        setTimeout(() => {
            if (loadingIndicator.classList.contains('active')) {
                loadingIndicator.classList.remove('active');
                listCounter.textContent = `⚠️ انتهت مهلة التحميل - محمّل: ${currentUsers.length}`;
                eventSource.close();
            }
        }, 300000);
    }

    function processRenderQueue() {
        if(renderQueue.length === 0) {
            isRenderingFromQueue = false;
            return;
        }
        
        isRenderingFromQueue = true;
        const chunk = renderQueue.splice(0, 5);
        const fragment = document.DocumentFragment();

        chunk.forEach(u => {
            const card = document.createElement('div');
            card.className = 'user-card';
            card.id = `user-${u.pk}`;

            let btnHtml = `<button class="action-btn btn-unfollow" onclick="singleAction('${u.pk}', 'unfollow')">${listType === 'following' ? 'إلغاء المتابعة 💔' : 'إزالة'}</button>`;

            card.innerHTML = `
                <div class="user-meta">
                    <img src="${u.profile_pic_url}" class="user-avatar" onerror="this.src='https://upload.wikimedia.org/wikipedia/commons/a/a5/Instagram_icon.png'">
                    <div class="user-details">
                        <h4>${u.username}</h4>
                        <p>${u.full_name || ''}</p>
                    </div>
                </div>
                <div class="user-actions">${btnHtml}</div>
            `;
            fragment.appendChild(card);
        });

        usersList.appendChild(fragment);
        usersList.scrollTop = usersList.scrollHeight;
        setTimeout(processRenderQueue, 2);
    }

    loadFollowersBtn.addEventListener('click', () => startLiveStream('followers'));
    loadFollowingBtn.addEventListener('click', () => startLiveStream('following'));

    // --- العمليات ---
    window.singleAction = async (pk, action) => {
        if(isUnfollowing) return alert('أوقف العملية الآلية أولاً.');
        const btn = document.querySelector(`#user-${pk} .btn-unfollow`);
        if(btn) { btn.disabled = true; btn.textContent = '⏳'; }
        
        try {
            const res = await fetch(`http://localhost:4500/api/${action}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: pk })
            });
            const data = await res.json();
            if(data.success) {
                if(btn) { btn.textContent = 'تم'; btn.style.background = '#ccc'; }
            } else {
                if(btn) { btn.textContent = 'خطأ'; btn.disabled = false; }
            }
        } catch(e) {}
    };

    async function processBulk() {
        if(!isUnfollowing) return;
        if(currentIndex >= currentUsers.length) {
            isUnfollowing = false;
            progressText.textContent = 'تم إنجاز القائمة بالكامل!';
            countdownText.textContent = '';
            stopBulkBtn.classList.add('hidden');
            startBulkBtn.classList.remove('hidden');
            return;
        }

        const user = currentUsers[currentIndex];
        progressText.textContent = `جاري إلغاء المتابعة لـ (${user.username}) - ${currentIndex} من ${currentUsers.length}`;
        countdownText.textContent = 'اتصال بالانستقرام...';
        
        const card = document.getElementById(`user-${user.pk}`);
        if(card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }

        let success = false;
        try {
            const res = await fetch('http://localhost:4500/api/unfollow', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.pk })
            });
            const data = await res.json();
            success = data.success;
        } catch(e) {}

        if(success) {
            if(card) {
                card.style.opacity = '0.5';
                const b = card.querySelector('.btn-unfollow');
                if(b) { b.textContent = 'مُلغى ✅'; b.style.backgroundColor = '#ccc'; }
            }
        }

        if(isUnfollowing) {
            currentIndex++;
            for(let sec = 40; sec > 0; sec--) {
                if(!isUnfollowing) break;
                countdownText.textContent = `(فترة السماح والأمان) ننتظر ${sec} ثانية...`;
                await new Promise(r => setTimeout(r, 1000));
            }
            if(isUnfollowing) processBulk();
        }
    }

    startBulkBtn.addEventListener('click', () => {
        if(listType !== 'following' || currentUsers.length === 0) return;
        if(!confirm('هل تود البدء بحذف المتابعين مع مهلة 40 ثانية آمنة؟')) return;

        isUnfollowing = true;
        startBulkBtn.classList.add('hidden');
        stopBulkBtn.classList.remove('hidden');
        progressContainer.classList.remove('hidden');
        
        processBulk();
    });

    stopBulkBtn.addEventListener('click', () => {
        isUnfollowing = false;
        countdownText.textContent = "تم إيقاف المعالجة بآمان.";
        stopBulkBtn.classList.add('hidden');
        startBulkBtn.classList.remove('hidden');
    });
});
