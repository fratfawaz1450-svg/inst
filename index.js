require('dotenv').config();
const { ApifyClient } = require('apify-client');

// تهيئة عميل Apify باستخدام التوكن من ملف .env
const client = new ApifyClient({
    token: process.env.APIFY_API_TOKEN,
});

async function fetchFollowers(targetUsername, limit = 100) {
    console.log(`بدأ جمع المتابعين للحساب: ${targetUsername}...`);

    // إعدادات البحث المطلوبة (تختلف قليلاً حسب الأداة "Actor" التي تختارها في Apify)
    // كمثال نستخدم Actor شائع لسحب الانستقرام. تأكد من استخدام الـ ID الصحيح للـ Actor من موقع Apify
    const actorId = 'apify/instagram-scraper'; // مثال لمعرف الأداة

    const input = {
        "search": targetUsername,
        "searchType": "user",
        "resultsLimit": limit
    };

    try {
        // تشغيل المهمة على Apify
        const run = await client.actor(actorId).call(input);

        console.log(`تم انتهاء المهمة بنجاح! جاري جلب البيانات...`);

        // جلب البيانات من قائمة النتائج (Dataset)
        const { items } = await client.dataset(run.defaultDatasetId).listItems();

        console.log(`تم العثور على ${items.length} نتيجة.`);

        // عرض بعض البيانات كمثال
        items.forEach((item, index) => {
            console.log(`${index + 1}. Username: ${item.username} - Full Name: ${item.fullName}`);
        });

        return items;

    } catch (error) {
        console.error("حدث خطأ أثناء الاتصال بـ Apify:", error.message);
    }
}

// تشغيل الدالة وتحديد اسم الحساب وعدد المتابعين المطلوب سحبهم
const TARGET_ACCOUNT = "instagram"; // ضع هنا اسم حساب انستقرام المستهدف
const FOLLOWERS_LIMIT = 50;

fetchFollowers(TARGET_ACCOUNT, FOLLOWERS_LIMIT);
