/* ==========================================================================
   DRIVE ELITE — Multi-Language Support (EN / ES / FR / AR)
   ========================================================================== */
window.DriveElite = window.DriveElite || {};

window.DriveElite.I18n = (function () {
    const DICT = {
        en: {
            'nav.home': 'Home',
            'nav.fleet': 'Fleet',
            'nav.howItWorks': 'Ride',
            'nav.deals': 'Deals',
            'nav.reviews': 'Reviews',
            'nav.compare': 'Compare',
            'nav.contact': 'Support',
            'auth.signUp': 'Sign Up',
            'auth.signIn': 'Sign In',
            'hero.eyebrow': 'CURATED AUTOMOTIVE & SUPERBIKE CONCIERGE',
            'hero.headline': '<span>Drive Beyond</span> <br>Ordinary Roads',
            'hero.subcopy': 'Command bespoke luxury cars, grand tourers, and championship superbikes with seamless instant booking and white-glove delivery.',
            'hero.exploreBtn': 'Explore Luxury Fleet',
            'hero.quickBookBtn': 'Book Instant Ride',
            'search.type': 'Vehicle Type',
            'search.location': 'Pickup Location',
            'search.pickup': 'Pickup Date & Time',
            'search.return': 'Return Date & Time',
            'search.price': 'Max Daily Rate',
            'search.submit': 'Check Availability'
        },
        es: {
            'nav.home': 'Inicio',
            'nav.fleet': 'Flota',
            'nav.howItWorks': 'Cómo Funciona',
            'nav.deals': 'Ofertas',
            'nav.reviews': 'Reseñas',
            'nav.compare': 'Comparar',
            'nav.contact': 'Soporte',
            'auth.signUp': 'Registrarse',
            'auth.signIn': 'Iniciar Sesión',
            'hero.eyebrow': 'CONSERJERÍA DE AUTOS Y SUPERBIKES DE LUJO',
            'hero.headline': '<span>Conduce Más Allá</span> <br>De Lo Ordinario',
            'hero.subcopy': 'Reserva autos exclusivos, gran turismo y motocicletas de alto rendimiento con entrega VIP al instante.',
            'hero.exploreBtn': 'Explorar Flota',
            'hero.quickBookBtn': 'Reserva Rápida',
            'search.type': 'Tipo de Vehículo',
            'search.location': 'Ubicación',
            'search.pickup': 'Fecha de Recogida',
            'search.return': 'Fecha de Devolución',
            'search.price': 'Tarifa Máxima',
            'search.submit': 'Ver Disponibilidad'
        },
        fr: {
            'nav.home': 'Accueil',
            'nav.fleet': 'Flotte',
            'nav.howItWorks': 'Fonctionnement',
            'nav.deals': 'Offres',
            'nav.reviews': 'Avis',
            'nav.compare': 'Comparer',
            'nav.contact': 'Support',
            'auth.signUp': 'S’inscrire',
            'auth.signIn': 'Connexion',
            'hero.eyebrow': 'CONCIERGERIE AUTOMOBILE & SUPERBIKE DE LUXE',
            'hero.headline': '<span>Conduisez Au-Delà</span> <br>Des Routes Ordinaires',
            'hero.subcopy': 'Commandez des voitures d’exception, coupés sport et superbikes avec réservation instantanée et service VIP.',
            'hero.exploreBtn': 'Explorer la Flotte',
            'hero.quickBookBtn': 'Réserver Maintenant',
            'search.type': 'Type de Véhicule',
            'search.location': 'Lieu de Prise',
            'search.pickup': 'Départ',
            'search.return': 'Retour',
            'search.price': 'Budget / Jour',
            'search.submit': 'Vérifier Disponibilité'
        },
        ar: {
            'nav.home': 'الرئيسية',
            'nav.fleet': 'الأسطول',
            'nav.howItWorks': 'كيف تعمل',
            'nav.deals': 'العروض',
            'nav.reviews': 'التقييمات',
            'nav.compare': 'مقارنة',
            'nav.contact': 'الدعم',
            'auth.signUp': 'إنشاء حساب',
            'auth.signIn': 'تسجيل الدخول',
            'hero.eyebrow': 'خدمة كونسيرج للسيارات الفاخرة والدراجات النارية',
            'hero.headline': '<span>قد نحو آفاق</span> <br>تتجاوز المألوف',
            'hero.subcopy': 'احجز سيارات فارهة ودراجات رياضية عالمية بضغطة زر مع تسليم فوري وخدمة كونسيرج متكاملة.',
            'hero.exploreBtn': 'استكشف الأسطول',
            'hero.quickBookBtn': 'احجز فوراً',
            'search.type': 'نوع المركبة',
            'search.location': 'موقع الاستلام',
            'search.pickup': 'تاريخ الاستلام',
            'search.return': 'تاريخ الإرجاع',
            'search.price': 'السعر اليومي',
            'search.submit': 'تحقق من التوفر'
        }
    };

    let currentLang = localStorage.getItem('de_lang') || 'en';

    function apply(lang) {
        currentLang = DICT[lang] ? lang : 'en';
        localStorage.setItem('de_lang', currentLang);
        document.documentElement.lang = currentLang;
        document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';

        const map = DICT[currentLang];
        document.querySelectorAll('[data-i18n]').forEach((el) => {
            const key = el.getAttribute('data-i18n');
            if (!map[key]) return;
            if (key === 'hero.headline') {
                el.innerHTML = map[key];
            } else {
                el.textContent = map[key];
            }
        });
    }

    function getLang() {
        return currentLang;
    }

    return { apply, getLang };
})();
