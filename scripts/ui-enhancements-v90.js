
(function(){
'use strict';
const map={'خيارات المنشور':'Options de la publication','تعديل المنشور':'Modifier la publication','تغيير الجمهور':'Modifier l’audience','نسخ رابط المنشور':'Copier le lien','إخفاء المنشور من المجتمع':'Masquer de la communauté','حذف المنشور نهائياً':'Supprimer définitivement','الإبلاغ عن المنشور':'Signaler la publication','حذف عندي فقط':'Supprimer pour moi','المكالمات':'Appels','سجل المكالمات':'Historique des appels','الفائتة':'Manqués','لا توجد مكالمات بعد.':'Aucun appel.','لا مكالمات فائتة.':'Aucun appel manqué.','سجّل الدخول لعرض سجل مكالماتك.':'Connectez-vous pour voir votre historique d’appels.','من يرى هذا المنشور؟':'Qui peut voir cette publication ?','الجميع':'Tout le monde','الأصدقاء فقط':'Amis uniquement','أنا فقط':'Moi uniquement','نشر في المجموعة':'Publier dans le groupe','لا توجد منشورات في هذه المجموعة بعد. ابدأ النقاش.':'Aucune publication dans ce groupe. Lancez la discussion.','المؤرشفة':'Archivées','تفضيلات هذه المحادثة':'Préférences de cette conversation','تثبيت المحادثة':'Épingler la conversation','إلغاء تثبيت المحادثة':'Désépingler la conversation','إضافة إلى المفضلة':'Ajouter aux favoris','إزالة من المفضلة':'Retirer des favoris','أرشفة المحادثة':'Archiver la conversation','إلغاء الأرشفة':'Désarchiver','كتم الإشعارات':'Mettre en sourdine','إيقاف الكتم':'Réactiver','ساعة واحدة':'1 heure','8 ساعات':'8 heures','أسبوع':'1 semaine','حتى أعيد تشغيلها':'Jusqu’à réactivation','لون الرسائل':'Couleur des messages','منشور':'Publication','→ رجوع':'→ Retour','↗ مشاركة الرابط':'↗ Partager le lien','اكتب تعليقاً...':'Écrire un commentaire...','لا توجد تعليقات بعد. كن أول من يعلّق.':'Aucun commentaire. Soyez le premier.','هذا المنشور غير متاح أو حُذف.':'Cette publication n’est pas disponible ou a été supprimée.','الأكثر تداولاً هذا الأسبوع':'Tendances de la semaine','فتح المنشور':'Ouvrir la publication','سجّل الدخول لعرض المنشور':'Connectez-vous pour voir la publication','وضع توفير البيانات':'Mode économie de données','كل المدن':'Toutes les villes','مفعّل. الصور تُحمَّل عند الضغط عليها.':'Activé. Les images se chargent au toucher.','متوقف. الصور تُحمَّل تلقائياً.':'Désactivé. Les images se chargent automatiquement.','مفعّل تلقائياً لأن شبكتك بطيئة. الصور تُحمَّل عند الضغط عليها.':'Activé automatiquement : votre réseau est lent. Les images se chargent au toucher.','فُعّل وضع توفير البيانات':'Mode économie de données activé','أُوقف وضع توفير البيانات':'Mode économie de données désactivé','تحميل الصورة':'Charger l’image','الرسائل المميزة':'Messages favoris','حفظ بنجمة':'Mettre en favori','إزالة النجمة':'Retirer des favoris','تثبيت الرسالة':'Épingler le message','بحث في المحادثة':'Rechercher dans la conversation','ابحث في الرسائل المحمّلة...':'Rechercher dans les messages chargés...','سجّل الدخول لعرض رسائلك المميزة.':'Connectez-vous pour voir vos messages favoris.','لم تحفظ أي رسالة بعد. اضغط مطولاً على رسالة واختر «حفظ بنجمة».':'Aucun message favori. Appuyez longuement sur un message et choisissez « Mettre en favori ».','تعذر تحميل الرسائل المميزة الآن.':'Impossible de charger les messages favoris.','جارٍ التحميل':'Chargement','مثبّتة':'Épinglé','لا نتائج':'Aucun résultat','📋 إعلانات واستطلاعات وفعاليات':'📋 Annonces, sondages et événements','→ كل المجموعات':'→ Tous les groupes','الإعلانات':'Annonces','الاستطلاعات':'Sondages','الفعاليات':'Événements','نشر الإعلان':'Publier l’annonce','لا توجد إعلانات بعد.':'Aucune annonce.','تثبيت':'Épingler','إلغاء التثبيت':'Désépingler','حذف':'Supprimer','＋ استطلاع جديد':'＋ Nouveau sondage','نشر الاستطلاع':'Publier le sondage','السؤال':'Question','لا توجد استطلاعات بعد.':'Aucun sondage.','إغلاق الاستطلاع':'Clore le sondage','＋ فعالية جديدة':'＋ Nouvel événement','نشر الفعالية':'Publier l’événement','العنوان':'Titre','التاريخ والوقت':'Date et heure','المكان (اختياري)':'Lieu (facultatif)','وصف (اختياري)':'Description (facultatif)','لا توجد فعاليات قادمة.':'Aucun événement à venir.','سأحضر':'J’y serai','ربما':'Peut-être','لن أحضر':'Je n’y serai pas','إلغاء الفعالية':'Annuler l’événement','تعذر التحميل الآن. حاول مرة أخرى.':'Chargement impossible. Réessayez.','الصفحات':'Pages','＋ إنشاء صفحة':'＋ Créer une page','اكتشف':'Découvrir','صفحاتي':'Mes pages','ابحث عن صفحة... (أو @معرّف)':'Rechercher une page... (ou @identifiant)','إنشاء صفحة جديدة':'Créer une nouvelle page','اسم الصفحة':'Nom de la page','المعرّف (إنجليزي)':'Identifiant (latin)','التصنيف':'Catégorie','المدينة (اختياري)':'Ville (facultatif)','نبذة (اختياري)':'Description (facultatif)','إنشاء الصفحة':'Créer la page','متابعة':'Suivre','تتابع هذه الصفحة':'Vous suivez cette page','→ كل الصفحات':'→ Toutes les pages','نشر باسم الصفحة':'Publier au nom de la page','لا توجد صفحات مطابقة.':'Aucune page correspondante.','لا تدير أي صفحة بعد. أنشئ صفحتك الأولى.':'Vous ne gérez aucune page. Créez votre première page.','سجّل الدخول لاستخدام الصفحات.':'Connectez-vous pour utiliser les pages.','لا توجد منشورات في هذه الصفحة بعد.':'Aucune publication sur cette page.','تم إنشاء الصفحة':'Page créée','استكشاف':'Explorer','المزيد':'Plus','ابحث في المنشورات...':'Rechercher dans les publications...','المنشورات':'Publications','الأشخاص':'Personnes','ابحث عن شخص بالاسم أو اسم المستخدم...':'Rechercher une personne par nom ou pseudo...','لا توجد منشورات مطابقة.':'Aucune publication correspondante.','لا يوجد أشخاص مطابقون.':'Aucune personne correspondante.','جارٍ البحث…':'Recherche en cours…','اكتب حرفين على الأقل للبحث.':'Saisissez au moins deux caractères.','اكتب حرفين على الأقل للبحث عن شخص.':'Saisissez au moins deux caractères pour chercher une personne.','سجّل الدخول لاستكشاف المنشورات والأشخاص.':'Connectez-vous pour explorer les publications et les personnes.','المكتبة':'Bibliothèque','ميزانيتي':'Mon budget','تعذر تنفيذ البحث الآن. حاول مرة أخرى.':'Impossible d’effectuer la recherche. Réessayez.',
'اطلعلي | مجتمعنا في مكان واحد':'Rim | Notre communauté au même endroit',
'مجتمعنا في مكان واحد':'Notre communauté au même endroit',
'دخول / حساب جديد':'Connexion / Inscription','دخول':'Connexion','حسابي':'Mon compte','● متصل':'● En ligne','● دون اتصال':'● Hors ligne',
'مرحباً بك':'Bienvenue','زائر في اطلعلي':'Visiteur de Rim','مساحة موريتانية تجمعنا':'Un espace mauritanien qui nous rassemble',
'خلّيك قريب من ناسك 🌿':'Restez proches de votre communauté 🌿','شارك يومك، تابع أصحابك، واكتشف ما يحدث حولك.':'Partagez votre quotidien, suivez vos amis et découvrez ce qui se passe autour de vous.',
'اكتشف المجتمعات ←':'Découvrir les communautés ←','مجتمعك اليوم':'Votre communauté aujourd’hui','موريتانيا تجمعنا':'La Mauritanie nous rassemble',
'أضف قصتك':'Ajouter votre story','الأصدقاء':'Amis','نشر':'Publier','آخر المنشورات':'Publications récentes','من المجتمع':'De la communauté',
'مجتمعات قد تهمك':'Communautés suggérées','عرض الكل':'Tout voir','💬 رسائل اطلعلي':'Messages Rim',
'محادثات خاصة بين الحسابات المسجلة، مع تحديث الرسائل عند الاتصال.':'Des conversations privées entre membres, mises à jour lorsque vous êtes connecté.',
'＋ محادثة جديدة':'＋ Nouvelle conversation','آخر رسالة تجريبية':'Dernier message de démonstration','تجريبية':'Démo','مرحباً بك في اطلعلي':'Bienvenue sur Rim',
'مجموعة تجريبية':'Groupe de démonstration','محادثة':'Conversation','كل المحادثات':'Toutes les conversations','إرسال':'Envoyer',
'المحادثة محلية في هذه النسخة':'Conversation locale sur cet appareil',
'لا يمكن تسليم رسالة إلى شخص بعيد دون اتصال شبكي. عند انقطاع الإنترنت تحفظ اطلعلي الرسالة في صندوق الصادر ولا تدّعي أنها وصلت.':'Une connexion Internet est nécessaire pour envoyer un message. En mode hors ligne, Rim conserve le message dans la boîte d’envoi sans prétendre qu’il a été livré.',
'صندوق الصادر':'Boîte d’envoi','0 رسالة':'0 message',
'🛍️ سوق اطلعلي':'🛍️ Marché Rim','إعلانات منتجات محلية من الحسابات المسجلة. لا يتضمن السوق دفعاً إلكترونياً أو ضماناً للبائعين.':'Des annonces locales publiées par les membres. Le paiement en ligne et la garantie des vendeurs ne sont pas encore disponibles.',
'＋ أضف منتجاً':'＋ Ajouter un produit','الكل':'Tout','الأغذية':'Alimentation','الملابس':'Vêtements','الإلكترونيات':'Électronique','المنزل':'Maison',
'لا توجد مدفوعات أو عمليات شراء حقيقية. لا تحول المال بناءً على هذه البيانات التجريبية.':'Aucun paiement ni achat réel n’est disponible. Ne transférez pas d’argent sur la base de ces annonces de démonstration.',
'📍 دليل الأماكن':'📍 Guide des lieux','اكتشف الأماكن العامة التي اقترحها الأعضاء وتم اعتمادها، أو أرسل اقتراح مكان للمراجعة.':'Découvrez les lieux publics proposés par les membres et approuvés, ou suggérez un lieu à examiner.',
'＋ اقترح مكاناً':'＋ Suggérer un lieu','أضف بيانات منشأة أو مكان عام فقط، ولا تكتب عنوان منزل أو بيانات شخصية.':'Ajoutez uniquement les informations d’un établissement ou d’un lieu public, jamais une adresse privée ou des données personnelles.',
'مطاعم':'Restaurants','مكتبات':'Librairies','أسواق':'Marchés','صيانة':'Réparation',
'🧰 خدمات اطلعلي':'🧰 Services Rim','أدوات يومية ومحتوى رقمي داخل منصة واحدة.':'Des outils du quotidien et du contenu numérique sur une seule plateforme.',
'إدارة المصاريف':'Gestion des dépenses','سجل مصروفاتك وراقب ميزانيتك على جهازك.':'Enregistrez vos dépenses et suivez votre budget sur cet appareil.',
'فتح الأداة':'Ouvrir l’outil','مكتبة PDF':'Bibliothèque PDF','احتفظ بالملفات التي تملك حق استخدامها.':'Conservez les fichiers que vous êtes autorisé à utiliser.',
'فتح المكتبة':'Ouvrir la bibliothèque','مساعد الوثائق':'Assistant de rédaction','إنشاء مسودات رسائل وطلبات إدارية.':'Préparez des brouillons de lettres et de demandes administratives.',
'فتح':'Ouvrir','التعليم':'Éducation','ملفات دراسية ومشاركة المعرفة.':'Ressources d’apprentissage et partage de connaissances.',
'الإعلانات المحلية':'Annonces locales','مساحة مستقبلية للترويج للمتاجر والخدمات.':'Un espace futur pour promouvoir les commerces et les services.',
'التفاصيل':'Détails','دعم صناع المحتوى':'Soutien aux créateurs','مكافآت للناشطين بعد توفر دخل وضوابط.':'Des récompenses pour les créateurs, lorsque les revenus et les règles seront en place.',
'الدفع الإلكتروني':'Paiement électronique','بنكيلي وسداد ومحافظ أخرى بعد اتفاقات رسمية.':'Bankily, Sedad et d’autres portefeuilles après des accords officiels.',
'تفاصيل الربط':'Détails de l’intégration','السلامة والخصوصية':'Sécurité et confidentialité','إدارة الحظر والبلاغات وضبط الخصوصية.':'Gérez les blocages, les signalements et vos préférences de confidentialité.',
'الإعدادات':'Paramètres','👥 مجتمعات اطلعلي':'👥 Communautés Rim',
'أنشئ مجتمعاً حسب المدينة أو الاهتمام، وانضم إلى المجموعات العامة.':'Créez une communauté par ville ou par centre d’intérêt, puis rejoignez les groupes publics.',
'＋ إنشاء مجموعة':'＋ Créer un groupe','ابحث عن مجموعة...':'Rechercher un groupe...',
'📚 مكتبة المعرفة':'📚 Bibliothèque de ressources','أضف ملفات PDF تملك حق استخدامها. الملفات الصغيرة المختارة تحفظ محلياً على هذا الجهاز.':'Ajoutez des PDF que vous avez le droit d’utiliser. Les petits fichiers sélectionnés sont enregistrés sur cet appareil.',
'＋ إضافة ملف PDF':'＋ Ajouter un fichier PDF','لا ترفع أو تشارك كتباً محمية بحقوق النشر دون إذن أو ترخيص. الحد التجريبي للملف 1 ميغابايت.':'Ne téléversez ni ne partagez de livres protégés sans autorisation ou licence. La limite de démonstration est de 1 Mo.',
'ملفاتي المحفوظة':'Mes fichiers enregistrés','🧾 ميزانيتي':'🧾 Mon budget','سجل مصروفاتك بشكل خاص على جهازك.':'Enregistrez vos dépenses en privé sur cet appareil.',
'إجمالي المصروفات المسجلة':'Total des dépenses enregistrées','0 أوقية':'0 ouguiya','عدد العمليات':'Nombre d’opérations',
'وصف المصروف':'Description de la dépense','المبلغ بالأوقية':'Montant en ouguiyas','حفظ المصروف':'Enregistrer la dépense',
'👤 حسابي في اطلعلي':'👤 Mon compte Rim','ملفك الشخصي في اطلعلي؛ حدّث اسم العرض والمدينة والنبذة.':'Votre profil Rim : modifiez votre nom affiché, votre ville et votre présentation.',
'زائر اطلعلي':'Visiteur Rim','موريتانيا · حساب تجريبي':'Mauritanie · compte de démonstration','تعديل الملف الشخصي':'Modifier le profil',
'المنشورات المحفوظة':'Publications enregistrées','تسجيل الخروج':'Se déconnecter','أعضاء اطلعلي وطلبات الصداقة':'Membres Rim et demandes d’amitié',
'لا نجمع وثائق الهوية في النموذج التجريبي. أي تحقق من الجنسية يحتاج سياسة واضحة وموافقة وحماية بيانات.':'La version de démonstration ne collecte aucun document d’identité. Toute vérification d’identité nécessiterait une politique claire, le consentement et la protection des données.',
'✨ مجتمع اطلعلي':'✨ Communauté Rim','أفكار وتجارب من المدن':'Idées et expériences des villes','سوق محلي':'Marché local','منتجات وإعلانات تجريبية':'Produits et annonces de démonstration',
'معرفة ومساعدة':'Connaissances et entraide','تعليم وموارد رقمية':'Éducation et ressources numériques','⚡ اختصارات':'⚡ Raccourcis',
'تصفح المنتجات':'Parcourir les produits','اكتشف الأماكن':'Découvrir les lieux','المجموعات':'Groupes','عن اطلعلي':'À propos de Rim',
'منصة موريتانية قيد التطوير تجمع المجتمع والمنتجات والأماكن والخدمات. بعض الخدمات المالية ما زالت غير مفعّلة.':'Une plateforme mauritanienne en développement qui réunit communauté, produits, lieux et services. Certains services financiers ne sont pas encore activés.',
'الرئيسية':'Accueil','الرسائل':'Messages','المنتجات':'Produits','الأماكن':'Lieux','الخدمات':'Services',
'اطلعلي © 2026 · منصة قيد التطوير · المدفوعات غير مفعّلة':'Rim © 2026 · Plateforme en développement · Paiements non disponibles',
'ما الجديد عندك اليوم؟ شارك لحظتك مع اطلعلي...':'Quoi de neuf aujourd’hui ? Partagez un moment avec Rim…',
'ابحث عن محادثة...':'Rechercher une conversation…','اكتب رسالة...':'Écrire un message…',
'ابحث عن منتج أو متجر أو مدينة...':'Rechercher un produit, une boutique ou une ville…','ابحث عن مكان أو مدينة...':'Rechercher un lieu ou une ville…',
'مثلاً: مشتريات المنزل':'Ex. : achats pour la maison','المبلغ':'Montant','شارك فكرة أو سؤالاً أو تجربة...':'Partagez une idée, une question ou une expérience…',
'اكتب تعليقك...':'Écrire un commentaire…','التنقل الرئيسي':'Navigation principale','التنبيهات':'Notifications','الملف الشخصي':'Profil',
'الرئيسية':'Accueil','إنشاء منشور':'Créer une publication','الملف الشخصي':'Profil','إغلاق':'Fermer',
'إرفاق صورة (اختياري)':'Ajouter une photo (facultatif)','سيظهر المنشور للأعضاء المسجلين. لا تشارك معلوماتك الخاصة أو عنوان منزلك.':'Votre publication sera visible par les membres connectés. Ne partagez pas d’informations privées ni votre adresse personnelle.',
'نشر الآن':'Publier maintenant','إلغاء':'Annuler','التعليقات':'Commentaires','أضف تعليقاً':'Ajouter un commentaire',
'إضافة التعليق':'Publier le commentaire','إضافة منتج تجريبي':'Ajouter un produit de démonstration','اسم المنتج':'Nom du produit','الفئة':'Catégorie',
'غذاء':'Alimentation','ملابس':'Vêtements','إلكترونيات':'Électronique','منزل':'Maison','السعر بالأوقية الجديدة':'Prix en ouguiyas (MRU)',
'المدينة':'Ville','نواكشوط':'Nouakchott','نواذيبو':'Nouadhibou','روصو':'Rosso','كيفه':'Kiffa','ألاك':'Aleg','النعمة':'Néma','مدينة أخرى':'Autre ville',
'سيظهر الإعلان للمستخدمين المسجلين. لا توجد مدفوعات أو تحقق من البائع في هذه النسخة.':'L’annonce sera visible par les membres connectés. Aucun paiement ni vérification du vendeur n’est disponible dans cette version.',
'حفظ':'Enregistrer','اسم العرض':'Nom affiché','نبذة قصيرة':'Courte présentation','حفظ التغييرات':'Enregistrer les modifications',
'تنبيه':'Information','حسناً':'OK','الإبلاغ عن منشور':'Signaler une publication',
'اختر سبباً واضحاً. تُرسل البلاغات إلى سجل المراجعة ولا تعني حذف المحتوى تلقائياً.':'Choisissez un motif précis. Les signalements sont enregistrés pour examen et ne suppriment pas automatiquement le contenu.',
'سبب البلاغ':'Motif du signalement','محتوى مزعج أو غير مرغوب':'Contenu indésirable','معلومات مضللة':'Informations trompeuses',
'إساءة أو تنمر':'Harcèlement ou intimidation','انتهاك الخصوصية':'Atteinte à la vie privée','محتوى غير مناسب':'Contenu inapproprié',
'سبب آخر':'Autre motif','إرسال البلاغ':'Envoyer le signalement','اقتراح مكان عام':'Suggérer un lieu public',
'اسم المكان':'Nom du lieu','خدمات':'Services','مساحات عامة':'Espaces publics','وصف العنوان العام (اختياري)':'Indication d’adresse publique (facultatif)',
'معلومات مفيدة (اختياري)':'Informations utiles (facultatif)','سيظهر اقتراحك لك بحالة «بانتظار المراجعة» إلى أن يتم اعتماده.':'Votre suggestion restera « en attente d’examen » jusqu’à son approbation.',
'إرسال الاقتراح':'Envoyer la suggestion','إشعارات اطلعلي':'Notifications Rim','آخر نشاطات حسابك':'Activité récente de votre compte',
'تحديد الكل كمقروء':'Tout marquer comme lu','إعادة المحاولة':'Réessayer','سجّل الدخول':'Connectez-vous',
'سجّل الدخول لرؤية المنشورات المشتركة والمشاركة مع المجتمع.':'Connectez-vous pour voir les publications et participer à la communauté.',
'تسجيل الدخول':'Se connecter','حساب جديد':'Créer un compte','أهلاً بك في اطلعلي':'Bienvenue sur Rim',
'مجتمع موريتاني يجمع الناس والاهتمامات':'Une communauté mauritanienne qui rassemble les personnes et les passions',
'أنشئ حساباً باسم عرض وبريد إلكتروني صالح. ستحتاج إلى تأكيد بريدك قبل الدخول عند تفعيل التأكيد.':'Créez un compte avec un nom affiché et une adresse e-mail valide. Lorsque la confirmation est activée, vous devrez confirmer votre adresse avant de vous connecter.',
'كيف تحب أن يراك الآخرون؟':'Comment souhaitez-vous apparaître ?','البريد الإلكتروني':'Adresse e-mail','كلمة المرور':'Mot de passe',
'8 أحرف على الأقل':'8 caractères minimum','إظهار':'Afficher','إخفاء':'Masquer',
'استخدم 8 أحرف على الأقل، واختر كلمة مرور لا تستخدمها في موقع آخر.':'Utilisez au moins 8 caractères et choisissez un mot de passe unique.',
'أدخل كلمة مرور حسابك.':'Saisissez le mot de passe de votre compte.','تأكيد كلمة المرور':'Confirmer le mot de passe',
'أعد كتابة كلمة المرور':'Saisissez à nouveau le mot de passe','دخول إلى اطلعلي':'Se connecter à Rim','إنشاء حسابي':'Créer mon compte',
'إعادة إرسال رسالة التفعيل':'Renvoyer l’e-mail de confirmation','تم إنشاء الحساب. افتح رسالة التأكيد التي أرسلناها إلى بريدك، ثم عد إلى اطلعلي لتسجيل الدخول.':'Compte créé. Ouvrez l’e-mail de confirmation que nous vous avons envoyé, puis revenez sur Rim pour vous connecter.',
'تم إنشاء الحساب وتسجيل الدخول.':'Compte créé et connexion réussie.','تم تسجيل الدخول.':'Connexion réussie.','تم تسجيل الخروج.':'Vous êtes déconnecté.',
'أدخل بريداً إلكترونياً صحيحاً.':'Saisissez une adresse e-mail valide.','أدخل كلمة المرور.':'Saisissez votre mot de passe.',
'أكمل الاسم والبريد وكلمة مرور من 8 أحرف على الأقل.':'Renseignez votre nom, votre e-mail et un mot de passe d’au moins 8 caractères.',
'اسم العرض يجب أن يكون بين حرفين و48 حرفاً.':'Le nom affiché doit contenir entre 2 et 48 caractères.',
'كلمة المرور يجب ألا تقل عن 8 أحرف.':'Le mot de passe doit contenir au moins 8 caractères.',
'كلمتا المرور غير متطابقتين.':'Les mots de passe ne correspondent pas.',
'جارٍ تسجيل الدخول...':'Connexion en cours…','جارٍ إنشاء حسابك...':'Création de votre compte…',
'تعذر الاتصال حالياً. تحقق من الإنترنت وحاول مجدداً.':'Connexion impossible pour le moment. Vérifiez Internet et réessayez.',
'تعذر إنشاء الحساب حالياً. تحقق من اتصالك وحاول مجدداً.':'Impossible de créer le compte pour le moment. Vérifiez votre connexion et réessayez.',
'تم إنشاء الحساب. افتح رسالة التأكيد التي أرسلناها إلى بريدك، ثم عد إلى اطلعلي لتسجيل الدخول.':'Compte créé. Ouvrez l’e-mail de confirmation, puis revenez sur Rim pour vous connecter.',
'أدخل البريد المستخدم عند إنشاء الحساب.':'Saisissez l’adresse utilisée lors de l’inscription.',
'إذا كان الحساب بانتظار التأكيد، فستصلك رسالة جديدة قريباً.':'Si votre compte attend une confirmation, un nouvel e-mail sera envoyé.',
'تعذر إرسال الرسالة الآن. حاول لاحقاً.':'Impossible d’envoyer l’e-mail pour le moment. Réessayez plus tard.',
'اسم المجموعة':'Nom du groupe','إنشاء مجتمع جديد':'Créer une nouvelle communauté',
'اجمع الناس حول اهتمام مشترك':'Rassemblez des personnes autour d’un intérêt commun',
'المجموعات الجديدة عامة ويمكن لأعضاء اطلعلي الانضمام إليها.':'Les nouveaux groupes sont publics et les membres de Rim peuvent les rejoindre.',
'مثلاً: محبو القراءة في نواكشوط':'Ex. : Amateurs de lecture à Nouakchott',
'المدينة والحي':'Ville et quartier','البيع والشراء':'Vente et achats','التقنية':'Technologie','الرياضة':'Sport',
'الترفيه والهوايات':'Loisirs et passions','الثقافة والقراءة':'Culture et lecture','المجتمع والمبادرات':'Communauté et initiatives',
'كل موريتانيا':'Toute la Mauritanie','وصف المجموعة':'Description du groupe',
'ما موضوع المجموعة؟ وما الذي سيجده الأعضاء فيها؟':'Quel est le thème du groupe ? Que pourront y trouver les membres ?',
'قبل الإنشاء':'Avant de créer','اختر اسماً واضحاً، واحترم خصوصية الأعضاء، ولا تنشر معلومات شخصية عن الآخرين.':'Choisissez un nom clair, respectez la vie privée des membres et ne publiez pas leurs informations personnelles.',
'إنشاء المجموعة':'Créer le groupe','انضمام':'Rejoindre','انضممت':'Vous avez rejoint','منشئ المجموعة':'Créateur du groupe',
'مغادرة المجموعة':'Quitter le groupe','لا توجد مجموعات بعد. أنشئ مجموعة وادعُ الآخرين للانضمام.':'Aucun groupe pour le moment. Créez-en un et invitez d’autres membres.',
'جارٍ إنشاء المجموعة...':'Création du groupe…','اسم المجموعة يجب أن يكون بين حرفين و70 حرفاً.':'Le nom du groupe doit contenir entre 2 et 70 caractères.',
'الوصف لا يتجاوز 500 حرف.':'La description ne peut pas dépasser 500 caractères.',
'تم إنشاء المجموعة وأصبحت منشئها':'Groupe créé : vous en êtes le créateur.',
'تعذر إنشاء المجموعة':'Impossible de créer le groupe','تعذر تحميل المجموعات':'Impossible de charger les groupes',
'أُنشئت المجموعة لكن تعذرت إضافة حسابك كمنشئ':'Le groupe a été créé, mais votre compte n’a pas pu être ajouté comme créateur.',
'إضافة صديق':'Ajouter','طلب مرسل':'Demande envoyée','قبول الطلب':'Accepter','رفض':'Refuser','مراسلة':'Message',
'حظر':'Bloquer','إلغاء الحظر':'Débloquer','أصبحتما صديقين في اطلعلي':'Vous êtes maintenant amis sur Rim',
'أُرسل طلب الصداقة':'Demande d’amitié envoyée','طلب صداقة':'Demande d’amitié',
'لا توجد محادثات بعد. ابدأ محادثة جديدة مع عضو في اطلعلي.':'Aucune conversation. Démarrez une nouvelle conversation avec un membre de Rim.',
'لا توجد منشورات بعد.':'Aucune publication pour le moment.','لا توجد منتجات منشورة بعد. يمكنك إضافة أول إعلان.':'Aucun produit pour le moment. Publiez la première annonce.',
'لا توجد أماكن مطابقة بعد. يمكنك اقتراح مكان عام ليُراجع قبل اعتماده.':'Aucun lieu correspondant. Vous pouvez suggérer un lieu public pour examen.',
'حساب اطلعلي':'Compte Rim','حساب اطلعلي':'Compte avec e-mail confirmé','ملف محلي':'Profil local',
'موقعك':'Votre lieu','الآن':'À l’instant','قبل قليل':'À l’instant','مسودة دون اتصال':'Brouillon hors ligne',
'لا توجد رسائل معلقة.':'Aucun message en attente.','تم نشر تعليقك':'Votre commentaire a été publié.',
'تم تسجيل البلاغ للمراجعة. شكراً لمساعدتك في حماية المجتمع.':'Votre signalement a été enregistré. Merci de contribuer à protéger la communauté.',
'تم تحديث ملفك الشخصي':'Votre profil a été mis à jour.','هذه منشوراتك المحفوظة':'Vos publications enregistrées',
'لا توجد منشورات محفوظة بعد.':'Aucune publication enregistrée pour le moment.',
'آخر نشاطات حسابك':'Activité récente de votre compte','إشعار غير مقروء':'notification non lue'
};
Object.assign(map,{
'تواصُل أقرب':'Plus proches, même à distance','محادثات خاصة، صور، ومجموعاتك في مكان واحد.':'Conversations privées, photos et groupes au même endroit.','رسالة جديدة':'Nouveau message','المحادثات':'Conversations','الأعضاء':'Membres','كل المحادثات':'Toutes les conversations','محادثة خاصة':'Conversation privée','مجموعة خاصة بالأعضاء':'Groupe réservé aux membres','تم الإرسال':'Envoyé','قُرئت':'Lu','إرفاق صورة':'Joindre une photo','إزالة':'Retirer','تغيير الصورة':'Changer la photo','إعدادات الحساب':'Paramètres du compte','مساحتك الخاصة':'Votre espace privé','⚙ الإعدادات':'⚙ Paramètres','تحكم في المظهر واللغة وبيانات الدخول والخصوصية.':'Gérez l’apparence, la langue, la connexion et la confidentialité.','مظهر التطبيق':'Apparence de l’application','اختر الألوان التي تناسب شاشتك':'Choisissez les couleurs de votre écran','نمط الشاشة':'Thème de l’écran','حسب الجهاز':'Selon l’appareil','فاتح — أبيض':'Clair — blanc','داكن — أسود':'Sombre — noir','يُحفظ اختيارك على هذا الجهاز.':'Votre choix est enregistré sur cet appareil.','العربية أو الفرنسية':'Arabe ou français','لغة الواجهة: العربية':'Langue de l’interface : arabe','بيانات خاصة لتسجيل الدخول واستعادة الحساب':'Informations privées pour la connexion et la récupération du compte','غير مربوط بعد':'Non associé','لم تتم إضافة رقم هاتف إلى الحساب.':'Aucun numéro de téléphone n’est associé au compte.','إضافة أو تغيير الرقم':'Ajouter ou modifier le numéro','حدّث كلمة مرور حسابك بأمان':'Mettez à jour votre mot de passe en toute sécurité','استخدم كلمة مرور فريدة لا تشاركها مع أي شخص.':'Utilisez un mot de passe unique et ne le partagez avec personne.','معلومات الملف الشخصي العامة':'Informations publiques du profil','اسم العرض والمدينة والنبذة تظهر في الأماكن التي تشارك فيها. رقم الهاتف لا يُحفظ في الملف العام ولا يظهر للأعضاء.':'Votre nom affiché, votre ville et votre présentation apparaissent dans vos activités. Votre numéro reste privé.','مراجعة بيانات الملف':'Vérifier les informations du profil','الرسائل والإشعارات':'Messages et notifications','راجع محادثاتك والتنبيهات':'Consultez vos conversations et notifications','فتح الرسائل':'Ouvrir les messages','الدخول برقم الهاتف وكلمة المرور، ولا يوجد رمز SMS. احتفظ برموز الاسترداد التي تنشئها مسبقاً لاستعادة حسابك عند الحاجة.':'Connexion par téléphone et mot de passe, sans code SMS. Conservez vos codes de récupération générés à l’avance pour retrouver votre compte si nécessaire.','الشروط والخصوصية وحذف الحساب':'Conditions, confidentialité et suppression du compte','معلومات قانونية وإدارة حسابك':'Informations légales et gestion de votre compte','سياسة الخصوصية':'Politique de confidentialité','شروط الاستخدام':'Conditions d’utilisation','حذف الحساب نهائي ولا يمكن التراجع عنه: تُحذف بياناتك ومنشوراتك ورسائلك وملفاتك.':'La suppression est définitive et irréversible : vos données, publications, messages et fichiers sont supprimés.','حذف حسابي نهائياً':'Supprimer définitivement mon compte','حذف الحساب نهائياً':'Supprimer le compte définitivement','سيُحذف حسابك وكل منشوراتك وتعليقاتك ورسائلك وملفاتك، والمجموعات والمحادثات التي أنشأتها. لا يمكن التراجع.':'Votre compte, vos publications, commentaires, messages et fichiers, ainsi que les groupes et conversations que vous avez créés, seront supprimés. Action irréversible.','اكتب كلمة «حذف» للتأكيد':'Écrivez « حذف » pour confirmer','رقم الهاتف خاص بتسجيل الدخول ولا يظهر للأعضاء الآخرين.':'Votre numéro sert à vous connecter et n’est pas visible par les autres membres.','استخدم رقم الهاتف مع رمز الدولة. لن يظهر رقمك في ملفك العام. سيبقى تسجيل الدخول بالبريد متاحاً للحسابات القديمة.':'Utilisez votre numéro avec l’indicatif du pays. Il ne sera pas affiché publiquement. La connexion par e-mail reste disponible pour les anciens comptes.','تأكيد رقم الهاتف':'Confirmer le numéro de téléphone','أدخل رمز التحقق الذي وصلك برسالة SMS.':'Saisissez le code reçu par SMS.','رمز التحقق':'Code de vérification','تأكيد الرقم':'Confirmer le numéro','إعادة إرسال الرمز':'Renvoyer le code','أرسلنا رمز تأكيد إلى رقمك. أدخله لإكمال إنشاء الحساب.':'Un code de confirmation a été envoyé à votre numéro. Saisissez-le pour terminer la création du compte.','تم تأكيد الرقم وتفعيل الحساب.':'Numéro confirmé et compte activé.','بريد الحساب القديم':'Ancien compte e-mail','البريد الإلكتروني للحساب الحالي':'Adresse e-mail du compte existant','ابحث بالاسم أو المدينة...':'Rechercher par nom ou ville…','ابحث عن محادثة...':'Rechercher une conversation…','ابدأ بكتابة اسم عضو.':'Commencez à saisir le nom d’un membre.','لا توجد نتائج مطابقة.':'Aucun résultat correspondant.','مراسلة':'Envoyer un message','معلومات المحادثة':'Informations de la conversation','إضافة أو تغيير رقم الهاتف':'Ajouter ou modifier le numéro de téléphone','استخدم الرقم بصيغة دولية. الرقم خاص بحساب الدخول ولن يظهر في ملفك العام.':'Utilisez le format international. Ce numéro reste privé et ne sera pas affiché sur votre profil.','كلمة المرور الحالية':'Mot de passe actuel','كلمة المرور الجديدة':'Nouveau mot de passe','تأكيد كلمة المرور الجديدة':'Confirmer le nouveau mot de passe','حفظ كلمة المرور':'Enregistrer le mot de passe','تغيير الغلاف':'Changer la couverture','💬 محادثة المجموعة':'💬 Discussion du groupe','تم تحديث صورتك الشخصية.':'Votre photo de profil a été mise à jour.'
});
Object.assign(map,{
'سجّل أو ادخل باستخدام بريدك الإلكتروني. سنرسل رمزاً مؤقتاً، ولن تحتاج إلى كلمة مرور.':'Inscrivez-vous ou connectez-vous avec votre adresse e-mail. Nous vous enverrons un code temporaire, sans mot de passe.',
'البريد الإلكتروني':'Adresse e-mail',
'أدخل رمز التحقق المكوّن من 6 أرقام الذي وصلك في بريدك.':'Saisissez le code de vérification à 6 chiffres reçu par e-mail.',
'رمز البريد الإلكتروني':'Code e-mail',
'تأكيد البريد الإلكتروني':'Confirmer l’adresse e-mail',
'تأكيد الرمز والدخول':'Confirmer le code et se connecter',
'إرسال رمز الدخول':'Envoyer le code de connexion',
'إرسال رمز التسجيل':'Envoyer le code d’inscription',
'تم إرسال رمز إلى بريدك الإلكتروني. افتح الرسالة وأدخل الرمز هنا.':'Un code a été envoyé à votre adresse e-mail. Ouvrez le message et saisissez-le ici.',
'لا تشارك رمز التحقق مع أي شخص. إذا لم يصل، افحص مجلد الرسائل غير المرغوبة.':'Ne partagez votre code avec personne. S’il n’arrive pas, vérifiez les courriers indésirables.',
'تم تأكيد البريد وتسجيل الدخول إلى اطلعلي.':'Adresse e-mail confirmée. Vous êtes connecté à Rim.',
'جارٍ إرسال رمز التحقق إلى بريدك الإلكتروني...':'Envoi du code de vérification à votre adresse e-mail…',
'أرسلنا رمزاً إلى بريدك الإلكتروني. افحص صندوق الوارد والرسائل غير المرغوبة ثم أدخل الرمز هنا.':'Nous avons envoyé un code à votre adresse e-mail. Vérifiez votre boîte de réception et les courriers indésirables.',
'خدمة البريد الافتراضية في Supabase ترسل فقط إلى عناوين فريق المشروع. يلزم إعداد SMTP مخصص لإرسال الرموز إلى بقية المستخدمين.':'Le service e-mail par défaut de Supabase n’envoie qu’aux membres de l’équipe du projet. Un SMTP personnalisé est nécessaire pour les autres utilisateurs.'
});


Object.assign(map,{
'مساحة للقراءة والاكتشاف':'Un espace de lecture et de découverte',
'مكتبة المعرفة':'Bibliothèque de connaissances',
'اكتشف كتبًا في الأدب والتاريخ والفكر والعلوم، واقرأ ما يتيحه مصدره داخل اطلعلي. تتغير الإتاحة من كتاب إلى آخر، وقد تكون بعض السجلات معاينة أو استعارة فقط.':'Découvrez des ouvrages de littérature, d’histoire, de pensée et de sciences, et lisez-les dans Rim lorsque la source le permet. La disponibilité varie selon les livres.',
'البحث عن الكتب':'Rechercher des livres',
'ابحث بعنوان الكتاب أو اسم المؤلف…':'Rechercher par titre ou nom d’auteur…',
'ابحث عن كتاب أو مؤلف':'Rechercher un livre ou un auteur',
'بحث':'Rechercher',
'لغة الكتاب':'Langue du livre',
'تصفية حسب لغة الكتاب':'Filtrer par langue du livre',
'كل اللغات':'Toutes les langues',
'العربية':'Arabe',
'الفرنسية':'Français',
'روايات':'Romans',
'تاريخ':'Histoire',
'فلسفة':'Philosophie',
'علوم':'Sciences',
'أدب عربي':'Littérature arabe',
'تُعرض الكتب باللغة المختارة. مرّر إلى الأسفل لاكتشاف المزيد.':'Les livres s’affichent dans la langue sélectionnée. Faites défiler pour en découvrir davantage.',
'نتائج البحث':'Résultats de recherche',
'استكشف الكتب':'Explorer les livres',
'بانتظار عبارة البحث':'En attente d’une recherche',
'عرض المزيد':'Afficher plus',
'رفوفي':'Mes étagères',
'مكتبتي الشخصية':'Ma bibliothèque',
'آخر ما قرأت · متابعة القراءة':'Récemment lus · Reprendre la lecture',
'الكتب المحفوظة':'Livres enregistrés',
'علاماتي المرجعية':'Mes marque-pages',
'الكتب دون اتصال':'Livres hors connexion',
'متابعة القراءة':'Reprendre la lecture',
'آخر كتب فتحتها':'Derniers livres ouverts',
'رفوفي المحفوظة':'Mes livres enregistrés',
'كتب تريد العودة إليها':'Livres à retrouver plus tard',
'مواضع حفظتها داخل الكتب':'Passages enregistrés dans les livres',
'القراءة دون اتصال':'Lecture hors connexion',
'نسخ مسموح بحفظها على هذا الجهاز':'Copies autorisées sur cet appareil',
'ملفاتي الخاصة':'Mes fichiers personnels',
'ملفات PDF التي أضفتها سابقًا على هذا الجهاز. تبقى خاصة بهذا الجهاز في النسخة الحالية.':'Les fichiers PDF ajoutés sur cet appareil. Ils restent privés sur cet appareil.',
'＋ إضافة ملف PDF':'＋ Ajouter un fichier PDF',
'ارفع فقط ملفات تملك حق استخدامها. الحد الحالي 900 كيلوبايت لكل ملف بسبب التخزين المحلي.':'Ajoutez uniquement des fichiers que vous êtes autorisé à utiliser. Limite actuelle : 900 Ko par fichier.',
'الإتاحة تُحدّد عند الفتح':'Disponibilité vérifiée à l’ouverture',
'فتح داخل اطلعلي':'Ouvrir dans Rim',
'☆ حفظ':'☆ Enregistrer',
'★ محفوظ':'★ Enregistré',
'إزالة من الكتب المحفوظة':'Retirer des livres enregistrés',
'حفظ الكتاب':'Enregistrer le livre',
'لا توجد نتائج مطابقة':'Aucun résultat correspondant',
'جرّب عنوانًا آخر أو غيّر لغة البحث.':'Essayez un autre titre ou changez la langue de recherche.',
'تصفح الكتب المتاحة باللغة المختارة. حمّل المزيد بالتمرير إلى أسفل.':'Parcourez les livres disponibles dans la langue choisie. Faites défiler pour charger la suite.',
'لا توجد نتائج بهذه اللغة في هذه الصفحة. جرّب موضوعًا آخر.':'Aucun résultat dans cette langue sur cette page. Essayez un autre sujet.',
'تعذر الاتصال بفهرس الكتب الآن. تحقق من اتصالك ثم أعد المحاولة.':'Impossible de joindre le catalogue pour le moment. Vérifiez votre connexion et réessayez.',
'لم تكتمل عملية البحث':'La recherche n’a pas abouti',
'ملف PDF خاص على هذا الجهاز.':'Fichier PDF personnel sur cet appareil.',
'نسخة متاحة دون اتصال محفوظة على هذا الجهاز.':'Copie hors connexion enregistrée sur cet appareil.',
'قارئ PDF المدمج في اطلعلي.':'Lecteur PDF intégré à Rim.',
'كتاب':'Livre',
'جارٍ تحميل الكتاب…':'Chargement du livre…',
'نجهّز القارئ والصفحات الأولى. قد يستغرق ذلك لحظات.':'Préparation du lecteur et des premières pages. Cela peut prendre quelques instants.',
'تم فتح القارئ':'Lecteur ouvert',
'ننتظر تجهيز الصفحات الأولى…':'Préparation des premières pages…',
'يستغرق التحميل وقتًا أطول من المعتاد':'Le chargement prend plus de temps que prévu',
'يبدو أن مصدر الكتاب يستجيب ببطء. يمكنك إعادة المحاولة أو العودة إلى المكتبة.':'La source du livre répond lentement. Réessayez ou retournez à la bibliothèque.',
'الصفحة السابقة':'Page précédente',
'الصفحة التالية':'Page suivante',
'رقم الصفحة':'Numéro de page',
'تصغير':'Réduire',
'تكبير':'Agrandir',
'ملاءمة عرض الصفحة':'Ajuster à la largeur',
'إظهار أدوات القراءة':'Afficher les outils de lecture',
'إغلاق القارئ والعودة إلى المكتبة':'Fermer le lecteur et revenir à la bibliothèque',
'إضافة علامة مرجعية':'Ajouter un marque-page',
'حفظ نسخة للقراءة دون اتصال':'Enregistrer une copie hors connexion',
'لا توجد نتائج':'Aucun résultat',
'كتبك التي تحفظها ستظهر هنا لتعود إليها بسهولة.':'Les livres enregistrés apparaîtront ici pour que vous puissiez les retrouver facilement.',
'لم تضف ملفات PDF شخصية بعد.':'Vous n’avez pas encore ajouté de fichiers PDF personnels.',
'رفوفك الشخصية':'Vos étagères personnelles',
'كل ما قرأته وحفظته في مكان واحد':'Tout ce que vous avez lu et enregistré au même endroit',
'قرأت مؤخراً':'Lus récemment','كتب محفوظة':'Livres enregistrés','علامات':'Marque-pages','دون اتصال':'Hors connexion',
'آخر ما قرأت':'Récemment lus','الكتب المحفوظة':'Livres enregistrés','علاماتي المرجعية':'Mes marque-pages',
'تابع من حيث توقفت':'Reprenez là où vous vous êtes arrêté',
'آخر الكتب التي فتحتها، مع العودة إلى آخر صفحة وصلت إليها.':'Vos derniers livres ouverts, avec reprise à la dernière page consultée.',
'رف الكتب المحفوظة':'Votre rayon de livres enregistrés',
'اجمع العناوين التي تريد الرجوع إليها لاحقاً.':'Rassemblez les titres que vous souhaitez retrouver plus tard.',
'علاماتك المرجعية':'Vos marque-pages',
'انتقل مباشرة إلى الصفحة التي حفظت موضعها أو احذف علامة لم تعد تحتاجها.':'Accédez directement aux pages marquées ou supprimez les marque-pages inutiles.',
'مكتبتك دون اتصال':'Votre bibliothèque hors connexion',
'النسخ المسموح بها والمحفوظة على هذا الجهاز، جاهزة للقراءة بلا إنترنت.':'Les copies autorisées enregistrées sur cet appareil, prêtes à être lues sans connexion.',
'إغلاق رفوفي':'Fermer mes étagères',
'تابع القراءة':'Reprendre la lecture',
'أضف كتاباً من الاستكشاف ليظهر هنا.':'Ajoutez un livre depuis la découverte pour le retrouver ici.',
'لا توجد علامات مرجعية بعد.':'Aucun marque-page pour le moment.',
'لا توجد كتب محفوظة بعد.':'Aucun livre enregistré pour le moment.',
'لا توجد نسخ محفوظة دون اتصال.':'Aucune copie enregistrée hors connexion.',
'قراءة':'Lire',
'ملف محفوظ على هذا الجهاز':'Fichier enregistré sur cet appareil',
'إمكانية القراءة داخل اطلعلي':'Lecture dans Rim',
'عُثر على':'Résultats trouvés :',
'كل الأقسام':'Toutes les sections',
'لغة الواجهة: العربية':'Langue de l’interface : arabe',
'العربية أو الفرنسية':'Arabe ou français',
'مكتبة PDF':'Bibliothèque PDF',
'المزيد':'Plus',
'الاشتراكات':'Abonnements',
'منشوراتي':'Mes publications',
'الأحدث':'Les plus récents',
'غير المقروءة':'Non lus',
'الخصوصية':'Confidentialité',
'الأعضاء':'Membres',
'الكل':'Tout',
'حفظ الإعدادات':'Enregistrer les paramètres',
'إلغاء':'Annuler',
'التالي':'Suivant',
'السابق':'Précédent',
'المحفوظات':'Enregistrés',
'رسائل تنتظر الإرسال':'Messages en attente d’envoi',
'سجّل الدخول لعرض أصدقائك.':'Connectez-vous pour voir vos amis.',
'سجّل الدخول لعرض محادثاتك.':'Connectez-vous pour voir vos conversations.'
});

Object.assign(map,{
'الفرنسية':'Français','الإنجليزية':'Anglais',
'مكتبة اطلعلي · اكتشف واقرأ':'Bibliothèque Rim · Découvrez et lisez',
'كل كتاب يفتح لك عالماً جديداً':'Chaque livre ouvre un nouveau monde',
'تصفّح رفوفاً متنوعة، اكتشف عناوين جديدة، وافتح الكتب المتاحة داخل اطلعلي.':'Parcourez des rayons variés, découvrez de nouveaux titres et ouvrez les livres disponibles dans Rim.',
'ابدأ الاستكشاف':'Commencer l’exploration',
'اقرأ':'Lisez','واكتشف':'et découvrez',
'روايات وأدب':'Romans et littérature','سير وشخصيات':'Biographies et personnalités','شعر':'Poésie',
'دليلك إلى المعرفة':'Votre guide du savoir',
'من الروايات الخالدة إلى أحدث ما أضيف للفهرس':'Des romans classiques aux dernières nouveautés du catalogue',
'رفوف متنوعة تتجدد مع كل زيارة.':'Des rayons variés renouvelés à chaque visite.',
'الأكثر رواجاً':'Les plus populaires','كتب يكثر الوصول إليها في فهرس الكتب':'Les titres les plus consultés du catalogue',
'الأدب والروايات':'Littérature et romans','روايات وأعمال أدبية من عصور مختلفة':'Romans et œuvres littéraires de différentes époques',
'التاريخ والحضارات':'Histoire et civilisations','تاريخ الشعوب والسير والحضارات':'Histoire des peuples, biographies et civilisations',
'العلوم والمعرفة':'Sciences et savoir','علوم وطبيعة وتقنية وتعليم':'Sciences, nature, technologie et éducation',
'الفلسفة والأفكار':'Philosophie et idées','الفكر وعلم النفس والمجتمع':'Pensée, psychologie et société',
'إضافات حديثة إلى الفهرس':'Nouveautés du catalogue','عناوين أضيفت حديثاً إلى مجموعة الكتب':'Titres récemment ajoutés au catalogue',
'اكتشف':'Découvrir','واصل الاكتشاف':'Continuez à explorer',
'مجموعة واسعة من العناوين من فهرس الكتب':'Une vaste sélection du catalogue',
'تصفح متواصل':'Exploration continue','جارٍ تجهيز المزيد من الكتب…':'Chargement d’autres livres…',
'استكشف رفوف المكتبة، واختر موضوعاً أو اكتب عنواناً للبحث.':'Explorez les rayons ou recherchez un titre.',
'مرّر إلى الأسفل لتحميل دفعة أخرى':'Faites défiler pour charger la suite',
'وصلت إلى نهاية النتائج المتاحة حالياً.':'Vous avez atteint la fin des résultats disponibles.',
'لم تصل نتائج لهذا الرف بعد. جرّب موضوعاً آخر أو أعد المحاولة.':'Aucun résultat pour ce rayon. Essayez un autre thème ou réessayez.',
'تعذّر تحميل هذا الرف.':'Impossible de charger ce rayon.',
'قراءة':'Lire'
});

let lang='ar';
try{lang=localStorage.getItem('rim_language')==='fr'?'fr':'ar'}catch{}
const textOriginal=new WeakMap(),textLast=new WeakMap(),attrState=new WeakMap();
function convert(source){
 if(lang!=='fr')return source;
 if(Object.prototype.hasOwnProperty.call(map,source))return map[source];
 let m=source.match(/^([\d٠-٩٬,]+)\s+رسالة(?: معلّقة)?$/);if(m)return m[1]+' message(s)';
 m=source.match(/^([\d٠-٩٬,]+)\s+منشورات?$/);if(m)return m[1]+' publication(s)';
 m=source.match(/^([\d٠-٩٬,]+)\s+تعليقات?$/);if(m)return m[1]+' commentaire(s)';
 m=source.match(/^([\d٠-٩٬,]+)\s+عضو(?: تجريبي)?$/);if(m)return m[1]+' membre(s)';
 m=source.match(/^([\d٠-٩٬,]+)\s+رسالة معلّقة$/);if(m)return m[1]+' message(s) en attente';
 m=source.match(/^(.*) · ([\d٠-٩٬,]+) عضو$/);if(m)return m[1]+' · '+m[2]+' membre(s)';
 m=source.match(/^(.*) · ([\d٠-٩٬,]+) عضو تجريبي$/);if(m)return m[1]+' · '+m[2]+' membre(s) de démonstration';
 return source;
}
window.rimLanguage=lang;
window.rimT=(ar,fr)=>lang==='fr'?(fr||convert(ar)||ar):ar;
function translateText(node){
 const parent=node.parentElement;if(!parent||parent.closest('script,style,textarea,input,code,pre,[contenteditable="true"],#languageToggle'))return;
 let original=textOriginal.get(node),last=textLast.get(node);
 if(original===undefined||node.nodeValue!==last){original=node.nodeValue;textOriginal.set(node,original)}
 const raw=original,leading=(raw.match(/^\s*/)||[''])[0],trailing=(raw.match(/\s*$/)||[''])[0];
 const core=raw.slice(leading.length,raw.length-trailing.length);
 if(!core)return;
 const next=leading+convert(core)+trailing;
 if(node.nodeValue!==next){textLast.set(node,next);node.nodeValue=next}else{textLast.set(node,next)}
}
function translateAttribute(el,name){
 if(!el.hasAttribute(name))return;
 let state=attrState.get(el);if(!state){state={};attrState.set(el,state)}
 const current=el.getAttribute(name),old=state[name];
 if(!old||current!==old.last)state[name]={source:current,last:current};
 const source=state[name].source,next=convert(source);
 if(current!==next){state[name].last=next;el.setAttribute(name,next)}else state[name].last=current;
}
function translateTree(root){
 if(!root)return;
 if(root.nodeType===Node.TEXT_NODE){translateText(root);return}
 if(root.nodeType!==Node.ELEMENT_NODE&&root.nodeType!==Node.DOCUMENT_NODE)return;
 if(root.nodeType===Node.ELEMENT_NODE&&!root.closest?.('script,style'))['placeholder','title','aria-label','alt'].forEach(a=>translateAttribute(root,a));
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 let n;while((n=walker.nextNode()))translateText(n);
}
function applyLanguage(){
 document.documentElement.lang=lang;
 document.documentElement.dir=lang==='fr'?'ltr':'rtl';
 if(document.body)document.body.dir=lang==='fr'?'ltr':'rtl';
 window.rimLanguage=lang;
 const button=document.getElementById('languageToggle');
 if(button){button.textContent=lang==='fr'?'عربي':'FR';button.setAttribute('aria-label',lang==='fr'?'Passer à l’arabe':'Passer au français');button.title=lang==='fr'?'Passer à l’arabe':'Passer au français'}
 document.title=lang==='fr'?'Rim | Communauté et services mauritaniens':'اطلعلي | مجتمعنا في مكان واحد';
 translateTree(document.body);
}
document.getElementById('languageToggle')?.addEventListener('click',()=>{
 lang=lang==='ar'?'fr':'ar';try{localStorage.setItem('rim_language',lang)}catch{}applyLanguage();
});
applyLanguage();
const observer=new MutationObserver(records=>{
 for(const record of records){
  if(record.type==='characterData')translateText(record.target);
  else if(record.type==='attributes')translateAttribute(record.target,record.attributeName);
  else record.addedNodes.forEach(node=>translateTree(node));
 }
});
observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label','alt']});
})();
