import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus, Eye, Download, Trash2, FileText, Loader2, AlertCircle,
} from 'lucide-react';

const COUNTRY_FLAGS = {
  singapore: '\u{1F1F8}\u{1F1EC}', malaysia: '\u{1F1F2}\u{1F1FE}',
  vietnam: '\u{1F1FB}\u{1F1F3}', thailand: '\u{1F1F9}\u{1F1ED}',
  indonesia: '\u{1F1EE}\u{1F1E9}', philippines: '\u{1F1F5}\u{1F1ED}',
  myanmar: '\u{1F1F2}\u{1F1F2}', cambodia: '\u{1F1F0}\u{1F1ED}',
  laos: '\u{1F1F1}\u{1F1E6}', brunei: '\u{1F1E7}\u{1F1F3}',
};

const STATUS_STYLES = {
  pending: 'bg-gray-100 text-gray-700',
  generating: 'bg-blue-50 text-blue-700 animate-pulse',
  completed: 'bg-green-50 text-green-700',
  failed: 'bg-red-50 text-red-700',
};

export default function Dashboard() {
  const { t } = useTranslation();
  const { api } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports');
      setReports(res.data.reports || res.data || []);
    } catch {
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDelete = async (id) => {
    if (!window.confirm(t('dashboard.actions.confirmDelete'))) return;
    try {
      await api.delete(`/reports/${id}`);
      setReports((prev) => prev.filter((r) => r._id !== id && r.id !== id));
    } catch {
      alert(t('common.failed'));
    }
  };

  const handleDownload = async (id) => {
    try {
      const res = await api.get(`/reports/${id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `report-${id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert(t('common.failed'));
    }
  };

  /* Loading skeleton */
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-48" />
          <div className="h-4 bg-gray-200 rounded w-72" />
          <div className="space-y-4 mt-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-gray-200 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-navy-700">{t('dashboard.title')}</h1>
          <p className="text-gray-500 mt-1">{t('dashboard.subtitle')}</p>
        </div>
        <Link to="/reports/new" className="btn-primary flex items-center gap-2 shrink-0 w-fit">
          <Plus className="w-4 h-4" />
          {t('nav.newReport')}
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      {/* Empty state */}
      {reports.length === 0 && !error && (
        <div className="card text-center py-16">
          <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">{t('dashboard.empty')}</h3>
          <p className="text-gray-500 mb-6">{t('dashboard.emptyDescription')}</p>
          <Link to="/reports/new" className="btn-primary inline-flex items-center gap-2">
            <Plus className="w-4 h-4" />
            {t('dashboard.createFirst')}
          </Link>
        </div>
      )}

      {/* Reports table (desktop) */}
      {reports.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden md:block card overflow-hidden p-0">
            <table className="w-full">
              <thead>
                <tr className="bg-navy-50 text-left text-sm font-medium text-navy-700">
                  <th className="px-6 py-3">{t('dashboard.columns.company')}</th>
                  <th className="px-6 py-3">{t('dashboard.columns.country')}</th>
                  <th className="px-6 py-3">{t('dashboard.columns.industry')}</th>
                  <th className="px-6 py-3">{t('dashboard.columns.status')}</th>
                  <th className="px-6 py-3">{t('dashboard.columns.createdAt')}</th>
                  <th className="px-6 py-3 text-right">{t('dashboard.columns.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.map((report) => {
                  const id = report._id || report.id;
                  const country = report.target_country || report.targetCountry || '';
                  const flag = COUNTRY_FLAGS[country.toLowerCase()] || '';
                  const status = report.status || 'pending';
                  return (
                    <tr key={id} className="hover:bg-gray-50 transition-colors duration-150">
                      <td className="px-6 py-4 font-medium text-gray-900">
                        {report.company_name || report.companyName}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {flag} {t(`report.countries.${country.toLowerCase()}`, country)}
                      </td>
                      <td className="px-6 py-4 text-gray-600">{report.company_industry || report.industry}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[status]}`}>
                          {t(`dashboard.status.${status}`)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-500 text-sm">
                        {new Date(report.created_at || report.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => navigate(`/reports/${id}`)}
                            className="p-2 text-gray-500 hover:text-navy-700 hover:bg-gray-100 rounded-lg transition-colors duration-150 cursor-pointer"
                            title={t('dashboard.actions.view')}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {status === 'completed' && (
                            <button
                              onClick={() => handleDownload(id)}
                              className="p-2 text-gray-500 hover:text-gold-600 hover:bg-gold-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title={t('dashboard.actions.download')}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(id)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-150 cursor-pointer"
                            title={t('dashboard.actions.delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-4">
            {reports.map((report) => {
              const id = report._id || report.id;
              const country = report.target_country || report.targetCountry || '';
              const flag = COUNTRY_FLAGS[country.toLowerCase()] || '';
              const status = report.status || 'pending';
              return (
                <div key={id} className="card">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-navy-700">
                        {report.company_name || report.companyName}
                      </h3>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {flag} {t(`report.countries.${country.toLowerCase()}`, country)}
                        {(report.company_industry || report.industry) && ` \u00b7 ${report.company_industry || report.industry}`}
                      </p>
                    </div>
                    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[status]}`}>
                      {t(`dashboard.status.${status}`)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 mb-3">
                    {new Date(report.created_at || report.createdAt).toLocaleDateString()}
                  </div>
                  <div className="flex items-center gap-2 border-t border-gray-100 pt-3">
                    <button
                      onClick={() => navigate(`/reports/${id}`)}
                      className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> {t('dashboard.actions.view')}
                    </button>
                    {status === 'completed' && (
                      <button
                        onClick={() => handleDownload(id)}
                        className="btn-outline text-xs px-3 py-1.5 flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" /> {t('dashboard.actions.download')}
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(id)}
                      className="ml-auto p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-150 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
