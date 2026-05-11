import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { ArrowLeft, Download, RefreshCw, Loader2, AlertCircle, FileText } from 'lucide-react';

export default function ReportView() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { api } = useAuth();
  const navigate = useNavigate();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/reports/${id}`);
      setReport(res.data.report || res.data);
    } catch {
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll while generating
  useEffect(() => {
    if (!report || report.status !== 'generating') return;
    const timer = setInterval(fetchReport, 5000);
    return () => clearInterval(timer);
  }, [report?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDownload = async () => {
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

  const handleRetry = async () => {
    try {
      await api.post(`/reports/${id}/retry`);
      fetchReport();
    } catch {
      alert(t('common.failed'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-gold-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <p className="text-gray-600 mb-4">{error}</p>
        <button onClick={fetchReport} className="btn-outline">
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (!report) return null;

  const status = report.status || 'pending';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Back button */}
      <button
        onClick={() => navigate('/dashboard')}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-navy-700 mb-6 cursor-pointer transition-colors duration-150"
      >
        <ArrowLeft className="w-4 h-4" />
        {t('reportView.back')}
      </button>

      <h1 className="text-2xl font-bold text-navy-700 mb-6">{t('reportView.title')}</h1>

      {/* Metadata card */}
      <div className="card mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-500">{t('dashboard.columns.company')}: </span>
            <span className="font-medium text-gray-900">{report.company_name || report.companyName}</span>
          </div>
          <div>
            <span className="text-gray-500">{t('dashboard.columns.country')}: </span>
            <span className="font-medium text-gray-900">
              {t(`report.countries.${(report.target_country || report.targetCountry || '').toLowerCase()}`, report.target_country || report.targetCountry)}
            </span>
          </div>
          <div>
            <span className="text-gray-500">{t('dashboard.columns.industry')}: </span>
            <span className="font-medium text-gray-900">{report.company_industry || report.industry}</span>
          </div>
          <div>
            <span className="text-gray-500">{t('dashboard.columns.createdAt')}: </span>
            <span className="font-medium text-gray-900">
              {new Date(report.created_at || report.createdAt).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Status-specific content */}
      {(status === 'pending' || status === 'generating') && (
        <div className="card text-center py-16">
          <div className="relative mx-auto w-16 h-16 mb-6">
            <div className="absolute inset-0 border-4 border-gold-100 rounded-full" />
            <div className="absolute inset-0 border-4 border-gold-500 rounded-full border-t-transparent animate-spin" />
          </div>
          <h3 className="text-lg font-semibold text-navy-700 mb-2">{t('reportView.generating')}</h3>
          <p className="text-gray-500">{t('reportView.generatingHint')}</p>
        </div>
      )}

      {status === 'completed' && (
        <div className="space-y-6">
          {/* Report content rendered as HTML if available */}
          {(report.content || report.html) && (
            <div
              className="card prose prose-sm max-w-none prose-headings:text-navy-700 prose-a:text-gold-600"
              dangerouslySetInnerHTML={{ __html: report.content || report.html }}
            />
          )}
          {!report.content && !report.html && (
            <div className="card text-center py-12">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">{t('reportView.title')}</p>
            </div>
          )}
          <div className="flex justify-center">
            <button onClick={handleDownload} className="btn-primary flex items-center gap-2">
              <Download className="w-4 h-4" />
              {t('reportView.download')}
            </button>
          </div>
        </div>
      )}

      {status === 'failed' && (
        <div className="card text-center py-16">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">{t('reportView.failed')}</h3>
          <p className="text-gray-500 mb-6">{t('reportView.failedHint')}</p>
          <button onClick={handleRetry} className="btn-primary flex items-center gap-2 mx-auto">
            <RefreshCw className="w-4 h-4" />
            {t('reportView.retry')}
          </button>
        </div>
      )}
    </div>
  );
}
