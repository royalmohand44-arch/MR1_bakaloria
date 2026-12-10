-- ============================================================
-- MR1 Research Studio — Seed (Migration 0002)
-- المواد الأربع + الاستبيانات الثابتة + إعدادات النظام
-- ملاحظة: أسئلة الاستبيانات ثابتة ومحددة مسبقًا — لا تُولَّد بالذكاء الاصطناعي.
-- يمكن تحديث الصياغة لاحقًا بإصدار جديد من الاستبيان (version) دون تغيير منطق التطبيق.
-- ============================================================

insert into public.subjects (slug, name, name_en, description, price, language) values
('arabic', 'اللغة العربية', 'Arabic Language', 'بحث عربي منظم يعتمد على بناء الحجة والأدلة والأسلوب الأدبي الواضح.', 149, 'ar'),
('english', 'اللغة الإنجليزية', 'English Language', 'A structured research paper in English built from your own answers and ideas.', 149, 'en'),
('history', 'التاريخ', 'History', 'تحليل تاريخي يميّز بين الحقائق والآراء ويوضح الأسباب والنتائج والدروس.', 149, 'ar'),
('programming', 'البرمجة', 'Programming', 'بحث يشرح فكرة مشروع برمجي ومشكلته وحله المقترح ونتائجه المتوقعة بصدق.', 199, 'ar');

-- ---------- استبيان اللغة العربية ----------
insert into public.questionnaires (subject_id, title, version)
select id, 'استبيان مشروع البحث — اللغة العربية', 1 from public.subjects where slug = 'arabic';

insert into public.questionnaire_questions (questionnaire_id, code, question_text, help_text, field_type, options, is_required, display_order)
select q.id, x.code, x.qt, x.ht, x.ft, x.op::jsonb, x.req, x.ord
from public.questionnaires q
join public.subjects s on s.id = q.subject_id and s.slug = 'arabic'
cross join (values
('topic_title','عنوان الموضوع','اكتب عنوان البحث كما تود أن يظهر في الغلاف.','text',null,true,1),
('why_chosen','سبب اختيار الموضوع','لماذا اخترت هذا الموضوع تحديدًا؟','textarea',null,true,2),
('main_idea','الفكرة الرئيسية','ما الفكرة أو الرسالة الأساسية التي تريد مناقشتها؟','textarea',null,true,3),
('problem','المشكلة أو القضية','ما المشكلة أو القضية التي يعالجها الموضوع؟','textarea',null,true,4),
('point_of_view','وجهة نظر الطالب','ما رأيك الشخصي في الموضوع؟ (سيُعرض كرأي لا كحقيقة علمية)','textarea',null,true,5),
('evidence','الأدلة والأمثلة','ما الأدلة أو الأمثلة أو النصوص التي تستند إليها؟','textarea',null,false,6),
('expected_results','النتائج التي توصل إليها أو تتوقعها','ما النتائج أو الاستنتاجات المتوقعة من البحث؟','textarea',null,true,7),
('solutions','الحلول والمقترحات','ما الحلول أو المقترحات التي تراها مناسبة للمشكلة؟','textarea',null,false,8),
('focus_points','أهم النقاط','أهم النقاط التي تريد التركيز عليها في البحث.','textarea',null,true,9)
) as x(code, qt, ht, ft, op, req, ord);

-- ---------- استبيان اللغة الإنجليزية ----------
insert into public.questionnaires (subject_id, title, version)
select id, 'Research Questionnaire — English', 1 from public.subjects where slug = 'english';

insert into public.questionnaire_questions (questionnaire_id, code, question_text, help_text, field_type, options, is_required, display_order)
select q.id, x.code, x.qt, x.ht, x.ft, x.op::jsonb, x.req, x.ord
from public.questionnaires q
join public.subjects s on s.id = q.subject_id and s.slug = 'english'
cross join (values
('topic_title','Research topic','Write the title of your research as you want it to appear. / اكتب عنوان البحث.','text',null,true,1),
('why_chosen','Why did you choose this topic?','Explain your reasons. / اشرح سبب اختيارك للموضوع.','textarea',null,true,2),
('main_idea','Main idea','What is the central idea you want to discuss? / الفكرة الرئيسية.','textarea',null,true,3),
('problem','Problem statement','What problem or question does your research address? / المشكلة التي يعالجها البحث.','textarea',null,true,4),
('point_of_view','Your opinion','What is your personal view? (It will be presented as an opinion, not a fact). / رأيك الشخصي.','textarea',null,true,5),
('evidence','Examples and supporting information','What examples or information support your idea? / الأمثلة والمعلومات الداعمة.','textarea',null,false,6),
('expected_findings','Expected findings','What do you expect to find or conclude? / النتائج المتوقعة.','textarea',null,true,7),
('solutions','Suggested solutions','What solutions or recommendations do you suggest? / الحلول المقترحة.','textarea',null,false,8),
('focus_points','Main points to discuss','The key points you want to cover. / أهم النقاط للتركيز عليها.','textarea',null,true,9)
) as x(code, qt, ht, ft, op, req, ord);

-- ---------- استبيان التاريخ ----------
insert into public.questionnaires (subject_id, title, version)
select id, 'استبيان مشروع البحث — التاريخ', 1 from public.subjects where slug = 'history';

insert into public.questionnaire_questions (questionnaire_id, code, question_text, help_text, field_type, options, is_required, display_order)
select q.id, x.code, x.qt, x.ht, x.ft, x.op::jsonb, x.req, x.ord
from public.questionnaires q
join public.subjects s on s.id = q.subject_id and s.slug = 'history'
cross join (values
('topic_title','عنوان الموضوع التاريخي','عنوان البحث التاريخي كما تود أن يظهر.','text',null,true,1),
('time_period','الفترة الزمنية','الحقبة أو السنوات التي يتناولها البحث (مثال: 1952–1970).','text',null,true,2),
('why_chosen','سبب اختيار الموضوع','لماذا اخترت هذا الحدث أو الموضوع؟','textarea',null,true,3),
('key_events','أهم الأحداث المرتبطة','ما أهم الأحداث المرتبطة بالموضوع بترتيبها؟','textarea',null,true,4),
('figures','الشخصيات التاريخية المؤثرة','من الشخصيات التي لعبت دورًا رئيسيًا؟ وما هذا الدور؟','textarea',null,false,5),
('causes','الأسباب والدوافع','ما الأسباب أو الدوافع التي أدت إلى الأحداث؟','textarea',null,true,6),
('effects','النتائج والآثار','ما النتائج والآثار قصيرة وطويلة المدى؟','textarea',null,true,7),
('point_of_view','وجهة نظر الطالب في الحدث','رأيك في الحدث (سيُعرض كتفسير/رأي لا كحقيقة).','textarea',null,true,8),
('lessons','الدروس المستفادة','ما الدروس التي يمكن استخلاصها؟','textarea',null,false,9),
('sources','المصادر أو المراجع المتاحة','أي كتب أو مصادر تعرفها عن الموضوع؟ (اتركها فارغة إن لم تكن متأكدًا)','textarea',null,false,10)
) as x(code, qt, ht, ft, op, req, ord);

-- ---------- استبيان البرمجة ----------
insert into public.questionnaires (subject_id, title, version)
select id, 'استبيان مشروع البحث — البرمجة', 1 from public.subjects where slug = 'programming';

insert into public.questionnaire_questions (questionnaire_id, code, question_text, help_text, field_type, options, is_required, display_order)
select q.id, x.code, x.qt, x.ht, x.ft, x.op::jsonb, x.req, x.ord
from public.questionnaires q
join public.subjects s on s.id = q.subject_id and s.slug = 'programming'
cross join (values
('project_name','اسم المشروع أو الموضوع','اسم المشروع البرمجي أو عنوان البحث.','text',null,true,1),
('problem','المشكلة التي يحاول المشروع حلها','ما المشكلة التي يعالجها المشروع؟','textarea',null,true,2),
('goal','الهدف من المشروع','ما الهدف الذي تريد تحقيقه؟','textarea',null,true,3),
('audience','الفئة المستفيدة','من يستفيد من هذا المشروع؟','textarea',null,true,4),
('solution_idea','فكرة الحل البرمجي','اشرح فكرة الحل بأسلوبك الخاص.','textarea',null,true,5),
('tools','التقنيات أو الأدوات المستخدمة','إن استخدمت أدوات أو لغات برمجة فعلاً اذكرها، وإن لم تستخدم بعد اتركها فارغة.','textarea',null,false,6),
('how_it_works','آلية عمل الحل','كيف يعمل الحل خطوة بخطوة؟','textarea',null,true,7),
('usage_examples','أمثلة على الاستخدام','أمثلة واقعية على استخدام المشروع.','textarea',null,false,8),
('challenges','التحديات المتوقعة','ما التحديات التي تتوقعها أثناء التنفيذ؟','textarea',null,false,9),
('expected_results','النتائج المتوقعة','ما النتائج التي تتوقعها؟ (لن يُذكر أنك نفذت أو اختبرت شيئًا دون دليل)','textarea',null,true,10),
('future_work','التطويرات المستقبلية','ما الإضافات أو التطويرات المستقبلية المقترحة؟','textarea',null,false,11)
) as x(code, qt, ht, ft, op, req, ord);

-- ---------- إعدادات النظام ----------
insert into public.system_settings (setting_key, setting_value) values
('gemini_model', '"gemini-2.5-flash"'),
('gemini_max_output_tokens', '8192'),
('gemini_price_per_1k_input', '0'),
('gemini_price_per_1k_output', '0'),
('ai_daily_limit_per_user', '20'),
('platform_notice', '"الأسعار قابلة للتعديل من لوحة الإدارة. الأسعار المعروضة هي أسعار افتراضية قابلة للتغيير."');
