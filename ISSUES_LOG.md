# سجل المشكلات المعالجة
وُجدت أثناء التشغيل والمراجعة البصرية، وعولجت قبل التسليم:

| # | المشكلة | الأثر | المعالجة |
|---|---|---|---|
| 1 | إضاءة مفرطة: أشعة الأوكولوس والتوهج يغسلان القاعة | المشهد أبيض ضبابي | خفض شدة الأشعة والسقف والشرائح وقوة Bloom وتعريض الكاميرا |
| 2 | المجسم المركزي غير ظاهر | المنصة فارغة | `update()` كان يصفّر ارتفاع المجسم كل إطار؛ ثُبّت الارتفاع الأساسي |
| 3 | شاشات الاستقبال لا تُرى | فصل النشأة بلا محتوى | إطار الشاشة كان متعامدًا معها؛ أُصلح وأُميلت الشاشات نحو الزائر وأُعيد توزيعها مع حركة الكاميرا |
| 4 | الكاميرا تبدأ خارج جدار القاعة | اختراق الجدار (198 إطارًا) | مُدّدت قاعة الاستقبال؛ اختبار آلي يتحقق أن الكاميرا داخل العمارة (الآن 0) |
| 5 | اسم TDN-1 يظهر عموديًا في الخاتمة | حروف فوق بعضها | تغيير تخطيط العنصر إلى flex |
| 6 | ترجمة نصية تتداخل مع شريط الفصول | نص غير مقروء | إعادة ضبط مواضع العنوان والترجمة والشريط |
| 7 | لوحة المعلومات تتصادم مع لوحة المخاطر ومع النقطة المحددة | تغطية المحتوى | اللوحة تفتح في الجهة المقابلة للنقطة، ولوحة المخاطر تنتقل للجهة الأخرى وتُصغَّر |
| 8 | الكاميرا الأمامية في التحليق داخل هيكل الطائرة | مشهد غير مفهوم | أُزيحت للأمام وأُخفيت الطائرة في هذا المنظور |
| 9 | عناصر الواجهة غير مقروءة فوق رمال الفصل ٤ | تباين ضعيف | تدرج داكن أعلى/أسفل الشاشة وخلفية لأدوات التحليق |
| 10 | جوال: لوحة المخاطر تغطي المشهد وتتزاحم الوسوم | ازدحام | تصغير وإخفاء أثناء فتح لوحة، وإظهار الوسوم عند التحديد فقط على اللمس |
| 11 | رقم الشاشة يظهر معكوسًا في العربية («04 / 01») | خطأ بصري | اتجاه نص لاتيني ثابت لهذا الوسم |
| 12 | تحذير Three.js: PCFSoftShadowMap أُزيل | تحذير في الكونسول | استخدام PCFShadowMap |
| 13 | الفصل ٤: رمال مسطحة، وعوارض صخرية مكعبة | مظهر بدائي | تظليل مخبوز للكثبان، وصخور متعرجة بطبقات لونية، وضباب أخف |

## مشكلات معروفة غير محلولة
- أرضيات القاعات بلا انعكاس فوري، ومظهر المجسم التمثيلي بسيط نسبيًا (حلقات حول كرة).
- التضاريس في الفصل ٤ إجرائية؛ تنقصها تفاصيل (نباتات، آثار رياح دقيقة).
- بقع الضوء الزائدة (توهج) ما زالت واضحة قرب أنوار الأرضية في بعض اللقطات.

## Pass 2 — typography and readability
- Arabic labels (`.mono`) had letter-spacing/uppercase that broke letter joining → plain sans, no tracking, 13px minimum.
- Subtitles washed out over bright light → dark halo behind text, larger size (18–22px), 1.7 leading, ≤640px measure, balanced wrapping.
- Panel body 16px with 1.85 leading; panel widened to 380px.
- Wordmark moved above the exhibit (it overlapped the sculpture).
- Bottom scrim and muted-text colour strengthened; chapter rail labels readable.
- Silent 404s removed: inline favicon; custom model now loads only with `?model`.
- Re-run: 28/28 automated checks.

## Pass 3 — black screen on double-click
- Opening `dist/index.html` from disk showed a black page with an unstyled "TDN-1": browsers block `type="module"` scripts and `crossorigin` CSS on `file://`.
- Fix: classic IIFE bundle (`vite.config.js`), verified by loading `file://…/dist/index.html`, entering the experience and rendering the scene with zero console errors. 28/28 checks re-run on the new build.

## Pass 4 — cinematic upgrade
- Free roam (W A S D + drag) with collision against the hall footprint and seamless hand-off to/from the scripted camera.
- Per-chapter colour script and four different chapter entrances (rise / iris / rack-focus / flash).
- World-space architectural panelling shader on all walls (seams, tone, plinth strip, grain, roughness variation).
- Word-masked kinetic chapter titles; chrome recedes after 5 s idle; slow idle drift on the intro.
- 28/28 automated checks re-run; walk test in `tools/walk-test.mjs` (moved 59→41 m, stayed inside, 0 errors).
- Honest gap: environment is still procedural; see JURY_REVIEW.md.

## Pass 5 — real photographic materials (CC0, Poly Haven, approved by the owner)
- Added `public/assets/pbr/` (concrete_slab_wall, concrete_floor_02, metal_plate, brown_photostudio_02 HDRI, 1k, ~8 MB, see LICENSE.txt). Wall detail is sampled triplanar in the wall shader; floor gets diffuse + normal + roughness; studio HDRI becomes the image-based light.
- Loads progressively over http(s). From `file://` browsers refuse local images in WebGL, so the procedural materials stay (nothing breaks). Verified: 28/28 checks, walk test, 0 console errors over http.
- `metal_plate` is downloaded but not yet used.
