require('dotenv').config();
const { IgApiClient } = require('instagram-private-api');

const ig = new IgApiClient();

// دالة لوضع وقت انتظار لعدم التعرض للحظر
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function startBot() {
    try {
        console.log('جاري تسجيل الدخول إلى انستقرام...');
        // إنشاء بيانات جهاز وهمي لتسجيل الدخول
        ig.state.generateDevice(process.env.IG_USERNAME);

        // تسجيل الدخول باستخدام اسم المستخدم وكلمة المرور من ملف .env
        await ig.account.login(process.env.IG_USERNAME, process.env.IG_PASSWORD);
        console.log('تم تسجيل الدخول بنجاح!');

        // 1. جلب قائمة المتابعين (Followers)
        console.log('\n--- جاري جلب متابعينك (Followers) ---');
        const followersFeed = ig.feed.accountFollowers(ig.state.cookieUserId);
        const followers = await followersFeed.items();
        console.log(`تم جمع ما يقارب ${followers.length} من متابعينك.`);
        followers.forEach((f, i) => {
            console.log(`${i + 1}. ${f.username}`);
        });

        // 2. جلب قائمة الأشخاص الذين تتابعهم (Following)
        console.log('\n--- جاري جلب قائمة الأشخاص الذين تتابعهم (Following) ---');
        const followingFeed = ig.feed.accountFollowing(ig.state.cookieUserId);
        const following = await followingFeed.items();
        console.log(`عدد الحسابات التي تتابعها: ${following.length}`);

        // 3. إلغاء المتابعة 
        console.log('\n--- البدء في عملية إلغاء المتابعة ---');
        for (let i = 0; i < following.length; i++) {
            const user = following[i];
            
            // طلب إلغاء المتابعة من سيرفرات انستقرام
            await ig.friendship.destroy(user.pk);
            console.log(`[${i + 1}/${following.length}] تم إلغاء متابعة: ${user.username}`);

            // ⚠️ تحذير: يجب وجود تأخير زمني بين كل عملية لتجنب حظر الحساب
            // انستقرام يحظر الحسابات التي تقوم بإلغاء مئات المتابعات في ثواني قليلة
            const waitTimeObj = 40000; // 40 ثانية
            console.log('انتظار 40 ثانية للأمان لتجنب التقييد/الحظر المفاجئ...');
            await delay(waitTimeObj);
        }

        console.log('\n✅ تمت العملية بنجاح. تم الانتهاء من جلب المتابعين وإنهاء المتابعات.');

    } catch (error) {
        console.error('حدث خطأ:', error.message);
    }
}

startBot();
