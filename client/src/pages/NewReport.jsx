import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import i18n from 'i18next';
import {
  ChevronRight, ChevronLeft, Check, Loader2, Plus, X, AlertTriangle,
  Building2, Globe2, HelpCircle, ClipboardCheck,
} from 'lucide-react';

const COUNTRIES = [
  { key: 'singapore', flag: '\u{1F1F8}\u{1F1EC}' },
  { key: 'malaysia', flag: '\u{1F1F2}\u{1F1FE}' },
  { key: 'vietnam', flag: '\u{1F1FB}\u{1F1F3}' },
  { key: 'thailand', flag: '\u{1F1F9}\u{1F1ED}' },
  { key: 'indonesia', flag: '\u{1F1EE}\u{1F1E9}' },
  { key: 'philippines', flag: '\u{1F1F5}\u{1F1ED}' },
  { key: 'myanmar', flag: '\u{1F1F2}\u{1F1F2}' },
  { key: 'cambodia', flag: '\u{1F1F0}\u{1F1ED}' },
  { key: 'laos', flag: '\u{1F1F1}\u{1F1E6}' },
  { key: 'brunei', flag: '\u{1F1E7}\u{1F1F3}' },
];

const SIZE_OPTIONS = ['micro', 'small', 'medium', 'large', 'enterprise'];
const REVENUE_OPTIONS = ['under1m', '1m_10m', '10m_100m', '100m_1b', 'over1b'];

const STEP_ICONS = [Building2, Globe2, HelpCircle, ClipboardCheck];

export default function NewReport() {
  const { t } = useTranslation();
  const { api } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    companyName: '',
    industry: '',
    companySize: '',
    revenue: '',
    overseasOperations: '',
    targetCountry: '',
    businessObjective: '',
    questions: [],
  });

  const steps = [
    t('report.steps.companyInfo'),
    t('report.steps.targetCountry'),
    t('report.steps.customQuestions'),
    t('report.steps.review'),
  ];

  const set = (key, val) => {
    setForm((f) => ({ ...f, [key]: val }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validateStep = () => {
    const errs = {};
    if (step === 0) {
      if (!form.companyName.trim()) errs.companyName = t('report.validation.companyNameRequired');
      if (!form.industry.trim()) errs.industry = t('report.validation.industryRequired');
    } else if (step === 1) {
      if (!form.targetCountry) errs.targetCountry = t('report.validation.countryRequired');
    } else if (step === 2) {
      if (!form.businessObjective.trim()) errs.businessObjective = t('report.validation.objectiveRequired');
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const next = () => { if (validateStep()) setStep((s) => Math.min(s + 1, 3)); };
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const addQuestion = () => set('questions', [...form.questions, '']);
  const removeQuestion = (i) => set('questions', form.questions.filter((_, idx) => idx !== i));
  const updateQuestion = (i, val) => {
    const q = [...form.questions];
    q[i] = val;
    set('questions', q);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await api.post('/reports', {
        company_name: form.companyName,
        company_industry: form.industry,
        company_size: form.companySize,
        company_revenue: form.revenue,
        overseas_operations: form.overseasOperations,
        target_country: form.targetCountry,
        business_objective: form.businessObjective,
        specific_questions: form.questions.filter((q) => q.trim()),
        lang: i18n.language === 'en' ? 'en' : 'zh',
      });
      setSuccess(true);
    } catch {
      alert(t('common.failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="card py-12">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Check className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-navy-700 mb-2">{t('report.success.title')}</h2>
          <p className="text-gray-500 mb-8">{t('report.success.message')}</p>
          <button onClick={() => navigate('/dashboard')} className="btn-primary">
            {t('report.actions.backToDashboard')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-navy-700">{t('report.title')}</h1>
        <p className="text-gray-500 mt-1">{t('report.subtitle')}</p>
      </div>

      {/* Stepper */}
      <div className="mb-10">
        <div className="flex items-center justify-between">
          {steps.map((label, i) => {
            const Icon = STEP_ICONS[i];
            const done = i < step;
            const active = i === step;
            return (
              <div key={i} className="flex-1 flex items-center">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-colors duration-200
                      ${done ? 'bg-gold-500 text-white' : active ? 'bg-navy-700 text-white' : 'bg-gray-200 text-gray-500'}`}
                  >
                    {done ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <span className={`mt-2 text-xs font-medium text-center hidden sm:block ${active ? 'text-navy-700' : 'text-gray-400'}`}>
                    {label}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <div className={`h-0.5 flex-1 mx-2 ${i < step ? 'bg-gold-500' : 'bg-gray-200'} transition-colors duration-200`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step content */}
      <div className="card">
        {step === 0 && <StepCompany form={form} set={set} errors={errors} t={t} />}
        {step === 1 && <StepCountry form={form} set={set} errors={errors} t={t} />}
        {step === 2 && (
          <StepQuestions
            form={form} set={set} errors={errors} t={t}
            addQuestion={addQuestion} removeQuestion={removeQuestion} updateQuestion={updateQuestion}
          />
        )}
        {step === 3 && <StepReview form={form} t={t} />}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
          {step > 0 ? (
            <button onClick={prev} className="btn-outline flex items-center gap-2">
              <ChevronLeft className="w-4 h-4" /> {t('report.actions.previous')}
            </button>
          ) : <div />}
          {step < 3 ? (
            <button onClick={next} className="btn-primary flex items-center gap-2">
              {t('report.actions.next')} <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="btn-primary flex items-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? t('report.actions.submitting') : t('report.actions.submit')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---- Sub-components ---- */

function FieldError({ msg }) {
  if (!msg) return null;
  return <p className="mt-1 text-sm text-red-600 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" />{msg}</p>;
}

function StepCompany({ form, set, errors, t }) {
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('report.fields.companyName')} *</label>
        <input className="input-field" value={form.companyName} onChange={(e) => set('companyName', e.target.value)}
          placeholder={t('report.fields.companyNamePlaceholder')} />
        <FieldError msg={errors.companyName} />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('report.fields.companyIndustry')} *</label>
        <input className="input-field" value={form.industry} onChange={(e) => set('industry', e.target.value)}
          placeholder={t('report.fields.companyIndustryPlaceholder')} />
        <FieldError msg={errors.industry} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('report.fields.companySize')}</label>
          <select className="input-field cursor-pointer" value={form.companySize} onChange={(e) => set('companySize', e.target.value)}>
            <option value="">--</option>
            {SIZE_OPTIONS.map((k) => <option key={k} value={k}>{t(`report.companySize.${k}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('report.fields.companyRevenue')}</label>
          <select className="input-field cursor-pointer" value={form.revenue} onChange={(e) => set('revenue', e.target.value)}>
            <option value="">--</option>
            {REVENUE_OPTIONS.map((k) => <option key={k} value={k}>{t(`report.revenue.${k}`)}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('report.fields.overseasOperations')}</label>
        <textarea className="input-field min-h-[100px]" value={form.overseasOperations}
          onChange={(e) => set('overseasOperations', e.target.value)}
          placeholder={t('report.fields.overseasOperationsPlaceholder')} />
      </div>
    </div>
  );
}

function StepCountry({ form, set, errors, t }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-4">{t('report.fields.targetCountry')} *</label>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {COUNTRIES.map((c) => {
          const selected = form.targetCountry === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => set('targetCountry', c.key)}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 cursor-pointer
                ${selected
                  ? 'border-gold-500 bg-gold-50 shadow-sm'
                  : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
            >
              <span className="text-3xl">{c.flag}</span>
              <span className={`text-sm font-medium ${selected ? 'text-gold-700' : 'text-gray-700'}`}>
                {t(`report.countries.${c.key}`)}
              </span>
            </button>
          );
        })}
      </div>
      <FieldError msg={errors.targetCountry} />
    </div>
  );
}

function StepQuestions({ form, set, errors, t, addQuestion, removeQuestion, updateQuestion }) {
  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('report.fields.businessObjective')} *</label>
        <textarea className="input-field min-h-[140px]" value={form.businessObjective}
          onChange={(e) => set('businessObjective', e.target.value)}
          placeholder={t('report.fields.businessObjectivePlaceholder')} />
        <FieldError msg={errors.businessObjective} />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">{t('report.fields.specificQuestions')}</label>
        <div className="space-y-3">
          {form.questions.map((q, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className="input-field flex-1"
                value={q}
                onChange={(e) => updateQuestion(i, e.target.value)}
                placeholder={t('report.fields.questionPlaceholder')}
              />
              <button
                type="button"
                onClick={() => removeQuestion(i)}
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-150 cursor-pointer"
                title={t('report.fields.removeQuestion')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addQuestion}
          className="mt-3 flex items-center gap-1.5 text-sm text-gold-600 hover:text-gold-500 font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t('report.fields.addQuestion')}
        </button>
      </div>
    </div>
  );
}

function StepReview({ form, t }) {
  const country = COUNTRIES.find((c) => c.key === form.targetCountry);
  const filteredQs = form.questions.filter((q) => q.trim());

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-navy-700">{t('report.review.title')}</h3>

      {/* Company info */}
      <div className="bg-gray-50 rounded-lg p-5 space-y-3">
        <h4 className="text-sm font-semibold text-navy-700 uppercase tracking-wide">{t('report.review.companyInfo')}</h4>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <div><dt className="text-gray-500">{t('report.fields.companyName')}</dt><dd className="font-medium text-gray-900">{form.companyName}</dd></div>
          <div><dt className="text-gray-500">{t('report.fields.companyIndustry')}</dt><dd className="font-medium text-gray-900">{form.industry}</dd></div>
          {form.companySize && <div><dt className="text-gray-500">{t('report.fields.companySize')}</dt><dd className="font-medium text-gray-900">{t(`report.companySize.${form.companySize}`)}</dd></div>}
          {form.revenue && <div><dt className="text-gray-500">{t('report.fields.companyRevenue')}</dt><dd className="font-medium text-gray-900">{t(`report.revenue.${form.revenue}`)}</dd></div>}
        </dl>
        {form.overseasOperations && (
          <div className="text-sm"><span className="text-gray-500">{t('report.fields.overseasOperations')}:</span> <span className="text-gray-900">{form.overseasOperations}</span></div>
        )}
      </div>

      {/* Target info */}
      <div className="bg-gray-50 rounded-lg p-5 space-y-3">
        <h4 className="text-sm font-semibold text-navy-700 uppercase tracking-wide">{t('report.review.targetInfo')}</h4>
        {country && (
          <p className="text-lg">{country.flag} {t(`report.countries.${country.key}`)}</p>
        )}
        <div className="text-sm"><span className="text-gray-500">{t('report.fields.businessObjective')}:</span> <span className="text-gray-900">{form.businessObjective}</span></div>
      </div>

      {/* Questions */}
      <div className="bg-gray-50 rounded-lg p-5 space-y-3">
        <h4 className="text-sm font-semibold text-navy-700 uppercase tracking-wide">{t('report.review.questions')}</h4>
        {filteredQs.length > 0 ? (
          <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
            {filteredQs.map((q, i) => <li key={i}>{q}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-gray-400 italic">{t('report.review.noQuestions')}</p>
        )}
      </div>

      {/* Notices */}
      <div className="bg-gold-50 border border-gold-100 rounded-lg p-4 text-sm text-gold-700 space-y-1">
        <p>{t('report.review.estimatedTime')}</p>
        <p className="flex items-start gap-1.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          {t('report.review.disclaimer')}
        </p>
      </div>
    </div>
  );
}
