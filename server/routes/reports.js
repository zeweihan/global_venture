import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import db from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { generateReport as llmGenerateReport } from '../services/llm.js';
import { generatePDF } from '../services/pdf.js';

const router = Router();

// All report routes require authentication
router.use(authenticate);

const REPORTS_DIR = path.resolve(process.cwd(), 'data', 'reports');

// Ensure reports directory exists
if (!fs.existsSync(REPORTS_DIR)) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

/**
 * Async report generation flow
 */
async function processReportGeneration(reportId) {
  try {
    // Update status to generating
    db.prepare('UPDATE reports SET status = ?, updated_at = datetime(?) WHERE id = ?')
      .run('generating', new Date().toISOString(), reportId);

    // Fetch report details
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
    if (!report) {
      throw new Error('报告记录不存在');
    }

    const userInput = {
      company_name: report.company_name,
      company_industry: report.company_industry,
      company_size: report.company_size,
      company_revenue: report.company_revenue,
      overseas_operations: report.overseas_operations,
      target_country: report.target_country,
      business_objective: report.business_objective,
      specific_questions: report.specific_questions,
    };

    // Step 1: Generate report content via LLM
    console.log(`[Report ${reportId}] Calling LLM (lang=${report.lang || 'zh'})...`);
    const reportData = await llmGenerateReport(userInput, report.lang || 'zh');

    // Step 2: Generate PDF
    const pdfFilename = `report_${reportId}_${Date.now()}.pdf`;
    const pdfPath = path.join(REPORTS_DIR, pdfFilename);

    console.log(`[Report ${reportId}] Generating PDF...`);
    await generatePDF(reportData, pdfPath);

    // Step 3: Update status to completed
    const relativePdfPath = path.relative(process.cwd(), pdfPath);
    db.prepare('UPDATE reports SET status = ?, pdf_path = ?, updated_at = datetime(?) WHERE id = ?')
      .run('completed', relativePdfPath, new Date().toISOString(), reportId);

    console.log(`[Report ${reportId}] Completed successfully`);
  } catch (err) {
    console.error(`[Report ${reportId}] Generation failed:`, err);
    db.prepare('UPDATE reports SET status = ?, error_message = ?, updated_at = datetime(?) WHERE id = ?')
      .run('failed', err.message, new Date().toISOString(), reportId);
  }
}

// POST /api/reports - Create a new report
router.post('/', (req, res) => {
  try {
    const {
      company_name,
      company_industry,
      company_size,
      company_revenue,
      overseas_operations,
      target_country,
      business_objective,
      specific_questions,
      lang,
    } = req.body;

    if (!company_name || !target_country) {
      return res.status(400).json({ error: '企业名称和目标国家为必填项' });
    }

    const questionsStr = specific_questions
      ? (typeof specific_questions === 'string' ? specific_questions : JSON.stringify(specific_questions))
      : null;

    const reportLang = lang === 'en' ? 'en' : 'zh';
    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO reports (user_id, company_name, company_industry, company_size, company_revenue, overseas_operations, target_country, business_objective, specific_questions, lang, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', datetime(?), datetime(?))
    `).run(
      req.user.id,
      company_name,
      company_industry || null,
      company_size || null,
      company_revenue || null,
      overseas_operations || null,
      target_country,
      business_objective || null,
      questionsStr,
      reportLang,
      now,
      now,
    );

    const reportId = result.lastInsertRowid;
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);

    // Kick off async generation (don't await)
    processReportGeneration(reportId);

    res.status(201).json({ report });
  } catch (err) {
    console.error('Create report error:', err);
    res.status(500).json({ error: '创建报告失败' });
  }
});

// GET /api/reports - List reports
router.get('/', (req, res) => {
  try {
    let reports;
    if (req.user.is_admin) {
      reports = db.prepare(
        'SELECT r.*, u.name as user_name, u.email as user_email FROM reports r LEFT JOIN users u ON r.user_id = u.id ORDER BY r.created_at DESC'
      ).all();
    } else {
      reports = db.prepare(
        'SELECT * FROM reports WHERE user_id = ? ORDER BY created_at DESC'
      ).all(req.user.id);
    }

    res.json({ reports });
  } catch (err) {
    console.error('List reports error:', err);
    res.status(500).json({ error: '获取报告列表失败' });
  }
});

// GET /api/reports/:id - Get report details
router.get('/:id', (req, res) => {
  try {
    const reportId = parseInt(req.params.id, 10);
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);

    if (!report) {
      return res.status(404).json({ error: '报告不存在' });
    }

    if (!req.user.is_admin && report.user_id !== req.user.id) {
      return res.status(403).json({ error: '无权访问此报告' });
    }

    res.json({ report });
  } catch (err) {
    console.error('Get report error:', err);
    res.status(500).json({ error: '获取报告详情失败' });
  }
});

// GET /api/reports/:id/pdf - Download PDF
router.get('/:id/pdf', (req, res) => {
  try {
    const reportId = parseInt(req.params.id, 10);
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);

    if (!report) {
      return res.status(404).json({ error: '报告不存在' });
    }

    if (!req.user.is_admin && report.user_id !== req.user.id) {
      return res.status(403).json({ error: '无权访问此报告' });
    }

    if (report.status !== 'completed' || !report.pdf_path) {
      return res.status(400).json({ error: '报告尚未生成完成' });
    }

    const absolutePath = path.resolve(process.cwd(), report.pdf_path);

    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: 'PDF文件不存在' });
    }

    const filename = `${report.company_name}_${report.target_country}_投资报告.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.sendFile(absolutePath);
  } catch (err) {
    console.error('Download PDF error:', err);
    res.status(500).json({ error: '下载PDF失败' });
  }
});

// POST /api/reports/:id/retry - Retry a failed report
router.post('/:id/retry', (req, res) => {
  try {
    const reportId = parseInt(req.params.id, 10);
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);

    if (!report) {
      return res.status(404).json({ error: '报告不存在' });
    }

    if (!req.user.is_admin && report.user_id !== req.user.id) {
      return res.status(403).json({ error: '无权操作此报告' });
    }

    if (report.status !== 'failed') {
      return res.status(400).json({ error: '只能重试失败的报告' });
    }

    db.prepare('UPDATE reports SET status = ?, error_message = NULL, updated_at = datetime(?) WHERE id = ?')
      .run('pending', new Date().toISOString(), reportId);

    processReportGeneration(reportId);

    res.json({ message: '已重新提交生成' });
  } catch (err) {
    console.error('Retry report error:', err);
    res.status(500).json({ error: '重试失败' });
  }
});

// DELETE /api/reports/:id - Delete a report
router.delete('/:id', (req, res) => {
  try {
    const reportId = parseInt(req.params.id, 10);
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);

    if (!report) {
      return res.status(404).json({ error: '报告不存在' });
    }

    if (!req.user.is_admin && report.user_id !== req.user.id) {
      return res.status(403).json({ error: '无权删除此报告' });
    }

    // Delete PDF file if it exists
    if (report.pdf_path) {
      const absolutePath = path.resolve(process.cwd(), report.pdf_path);
      if (fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
      }
    }

    db.prepare('DELETE FROM reports WHERE id = ?').run(reportId);

    res.json({ message: '报告已删除' });
  } catch (err) {
    console.error('Delete report error:', err);
    res.status(500).json({ error: '删除报告失败' });
  }
});

export default router;
