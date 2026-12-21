# تقرير الاختبار — TDN-1 Showcase
تاريخ التشغيل: 2026-12-20T19:43:39.237Z
البيئة: Chromium (Playwright) على Apple M1، معالج رسوميات: `ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)`.
النتيجة: **28/28 passed** (سكربت `tools/test.mjs`). اللقطات في `docs/screenshots/` (تمت مراجعة معظمها بصريًا وقت التطوير).

| | الاختبار | التفصيل |
|---|---|---|
| ✅ | boot < 8s | 545 ms |
| ✅ | chapter 1 loads (النشأة) |  |
| ✅ | chapter 2 loads (الكشف) |  |
| ✅ | chapter 3 loads (الاستكشاف) |  |
| ✅ | chapter 4 loads (التحليق الافتراضي) |  |
| ✅ | chapter 5 loads (الرؤية المؤسسية) |  |
| ✅ | chapter 6 loads (التوطين الصناعي) |  |
| ✅ | chapter 7 loads (خارطة الطريق) |  |
| ✅ | chapter 8 loads (الخاتمة) |  |
| ✅ | camera never left the architecture (rig mode) | out-of-bounds frames: 0 |
| ✅ | hotspot click opens panel | 5 hotspots visible |
| ✅ | Escape closes panel |  |
| ✅ | drag rotates and wheel zooms the exhibit | Δθ=-1.20 r 7.1→6.9 |
| ✅ | flight steering responds to keys | lateral target 16.8 m |
| ✅ | flight camera + speed controls | cam=fpv speed=1.15 |
| ✅ | language toggle -> English / LTR |  |
| ✅ | quality cycle (auto/high/medium/low) without errors |  |
| ✅ | sound toggle without errors |  |
| ✅ | H hides the interface |  |
| ✅ | high quality >= 30 fps on this machine | 60.2 fps, worst frame 17 ms, JS heap 36 MB |
| ✅ | no external requests (offline-safe) | 11 local requests, 0 external blocked |
| ✅ | no console errors on desktop run |  |
| ✅ | executive mode advances 1→8 by itself | sequence 0,1,2,3,4,5,6,7 |
| ✅ | presenter: next/back/pause/replay/jump | next→1 back→0 paused=true replay→0 jump5→4 |
| ✅ | no console errors in executive/presenter runs |  |
| ✅ | mobile: no horizontal overflow |  |
| ✅ | mobile: touch targets >= 34px | 0 too small |
| ✅ | mobile run without console errors |  |

الأداء المقيس (فصل الاستكشاف، جودة عالية، 1440×900): 60 إطارًا/ث، أسوأ إطار 17 مللي ثانية، ذاكرة JS ≈ 36 MB.

## ما راجعته بصريًا (لقطات فعلية)
مقدمة الدخول، كل فصل من الثمانية في ثلاث لحظات تقريبًا (عربي، سطح المكتب)، الفصل ٤ بالإنجليزية، وستة مشاهد على جوال عمودي 390×844. أصلحتُ ما ظهر فيها (انظر `ISSUES_LOG.md`).

## غير منفّذ أو محدود (بصدق)
1. **لا مجسمات من Blender**: كل الهندسة مبنية بالكود (إجرائية). المجسم المركزي **تمثيلي مجرد** (كرة سوداء + حلقات + ست عقد ذهبية) وليس تصميم TDN-1 ولا هيكل طائرة. دعم استبداله بـ `tdn1.glb` مكتوب لكن **لم يُجرَّب بملف حقيقي** لعدم توفر ملف.
2. **لم أطّلع على الوثيقة والفيديو**: لم يُرفق أي ملف مع الطلب. كل المحتوى مستمد من نص الطلب فقط، ولم أضف أي معلومة خارجه. لم أطابق المحتوى مع مصادر أصلية.
3. **افتراضات للمراجعة**: (أ) المرحلة الراهنة تُعرض بوصفها «١ التصور الأولي» في خارطة الطريق. (ب) عنوان «الإشراف البشري» وغيره من بنود الفصل ٥ وُسمت «قيد الدراسة/مستهدف» ولا تدّعي وجود آلية. (ج) معنى الاسم TDN-1 لم يُفسَّر.
4. **التعليق الصوتي**: لا يوجد تسجيل بشري. مسار الملفات جاهز. مسار صوت النظام المحلي مكتوب لكن **لم أختبره** (لا أصوات في بيئة الاختبار الآلي).
5. **الصوت**: مُولَّد برمجيًا (طبقات هادئة + أصوات انتقال ونقر). تحققت فقط من خلوّه من الأخطاء وتشغيل التبديلات، **ولم أستمع إليه**، فجودته وتوازنه غير مُقيَّمين.
6. **المؤثرات**: الأشعة الحجمية مجسمات مضيئة مُزيَّفة وليست Ray-marching؛ عمق الميدان (Bokeh) في الجودة «عالية» فقط ويُعطَّل في التحليق؛ **لا انعكاسات مستوية فورية** للأرضيات (المعادن تعكس خريطة بيئة فقط).
7. **التوافق**: اختُبر على Chromium/Apple M1 فقط. لم أختبر Safari أو Firefox أو Windows أو أجهزة ضعيفة الرسوميات أو أجهزة جوال حقيقية (الجوال: محاكاة بنافذة 390×844 ولمس). التبديل التلقائي للجودة مكتوب ولم يُختبر على جهاز بطيء فعليًا.
8. **اختبار الوضع التنفيذي**: تحققتُ من تسلسل الفصول ١→٨ تلقائيًا بالقفز إلى نهاية كل خط زمني، **لا** بتشغيل كامل بالزمن الحقيقي. مدة العرض الكاملة (~٤ دقائق) تقدير.
9. **ملء الشاشة** لم يُختبر آليًا (يتطلب إيماءة مستخدم)؛ الكود يستدعي واجهة المتصفح القياسية.
10. **المراجع الإبداعية**: بحث ويب فقط (مجموعات Awwwards وأمثلة three.js)، ولم أفتح مواقع المراجع وأقارنها لقطة بلقطة. لم تُضف إلى مكتبة المراجع.
