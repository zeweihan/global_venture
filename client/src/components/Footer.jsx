import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="bg-navy-900 text-white/60 text-sm py-6 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-1">
        <p>{t('footer.copyright')}</p>
        <p>{t('footer.disclaimer')}</p>
      </div>
    </footer>
  );
}
