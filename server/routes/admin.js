import { Router } from 'express';
import db from '../db.js';
import { DEFAULT_SYSTEM_PROMPT, DEFAULT_SYSTEM_PROMPT_EN } from '../prompts/report.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

// Helper to read all settings
function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const row of rows) {
    settings[row.key] = row.value;
  }
  return settings;
}

// All admin routes require authentication and admin role
router.use(authenticate, requireAdmin);

// GET /api/admin/settings
router.get('/settings', (req, res) => {
  try {
    res.json({ settings: getAllSettings() });
  } catch (err) {
    console.error('Get settings error:', err);
    res.status(500).json({ error: '获取设置失败' });
  }
});

// PUT /api/admin/settings
router.put('/settings', (req, res) => {
  try {
    const { key, value, settings } = req.body;

    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );

    if (settings && typeof settings === 'object') {
      const updateMany = db.transaction((entries) => {
        for (const [k, v] of Object.entries(entries)) {
          upsert.run(k, String(v));
        }
      });
      updateMany(settings);
    } else if (key) {
      upsert.run(key, String(value));
    } else {
      return res.status(400).json({ error: '请提供 key/value 或 settings 对象' });
    }

    res.json({ settings: getAllSettings() });
  } catch (err) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: '更新设置失败' });
  }
});

// GET /api/admin/config - Get LLM configuration
router.get('/config', (req, res) => {
  try {
    const settings = getAllSettings();
    res.json({
      config: {
        llm_provider: settings.llm_provider || 'openrouter',
        llm_model: settings.llm_model || 'google/gemini-2.5-flash-preview',
        image_enabled: settings.image_enabled === 'true',
      },
    });
  } catch (err) {
    console.error('Get config error:', err);
    res.status(500).json({ error: '获取配置失败' });
  }
});

// PUT /api/admin/config - Update LLM configuration
router.put('/config', (req, res) => {
  try {
    const { llm_provider, image_enabled } = req.body;
    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );

    const PROVIDER_MODEL_MAP = {
      openrouter: 'google/gemini-2.5-flash-preview',
      kimi: 'moonshot-v1-128k',
      gemini: 'gemini-2.5-flash-preview-05-20',
      deepseek: 'deepseek-chat',
    };

    if (llm_provider) {
      upsert.run('llm_provider', llm_provider);
      upsert.run('llm_model', PROVIDER_MODEL_MAP[llm_provider] || llm_provider);
    }
    if (typeof image_enabled !== 'undefined') {
      upsert.run('image_enabled', String(!!image_enabled));
    }

    const settings = getAllSettings();
    res.json({
      config: {
        llm_provider: settings.llm_provider,
        llm_model: settings.llm_model,
        image_enabled: settings.image_enabled === 'true',
      },
    });
  } catch (err) {
    console.error('Update config error:', err);
    res.status(500).json({ error: '更新配置失败' });
  }
});

// GET /api/admin/prompt - Get system prompts (both languages)
router.get('/prompt', (req, res) => {
  try {
    const settings = getAllSettings();
    res.json({
      system_prompt: settings.system_prompt || DEFAULT_SYSTEM_PROMPT,
      system_prompt_en: settings.system_prompt_en || DEFAULT_SYSTEM_PROMPT_EN,
    });
  } catch (err) {
    console.error('Get prompt error:', err);
    res.status(500).json({ error: '获取提示词失败' });
  }
});

// PUT /api/admin/prompt - Update system prompt(s)
router.put('/prompt', (req, res) => {
  try {
    const { system_prompt, system_prompt_en } = req.body;
    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    if (system_prompt) {
      upsert.run('system_prompt', system_prompt);
    }
    if (system_prompt_en) {
      upsert.run('system_prompt_en', system_prompt_en);
    }
    if (!system_prompt && !system_prompt_en) {
      return res.status(400).json({ error: '提示词不能为空' });
    }
    const settings = getAllSettings();
    res.json({
      system_prompt: settings.system_prompt,
      system_prompt_en: settings.system_prompt_en,
    });
  } catch (err) {
    console.error('Update prompt error:', err);
    res.status(500).json({ error: '更新提示词失败' });
  }
});

// POST /api/admin/prompt/reset - Reset system prompts to default
router.post('/prompt/reset', (req, res) => {
  try {
    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    upsert.run('system_prompt', DEFAULT_SYSTEM_PROMPT);
    upsert.run('system_prompt_en', DEFAULT_SYSTEM_PROMPT_EN);
    res.json({
      system_prompt: DEFAULT_SYSTEM_PROMPT,
      system_prompt_en: DEFAULT_SYSTEM_PROMPT_EN,
    });
  } catch (err) {
    console.error('Reset prompt error:', err);
    res.status(500).json({ error: '重置提示词失败' });
  }
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  try {
    const users = db.prepare(
      'SELECT id, email, name, is_admin, created_at FROM users ORDER BY created_at DESC'
    ).all();

    res.json({
      users: users.map((u) => ({ ...u, is_admin: !!u.is_admin })),
    });
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: '获取用户列表失败' });
  }
});

// PUT /api/admin/users/:id
router.put('/users/:id', (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const user = db.prepare('SELECT id, email, name, is_admin, created_at FROM users WHERE id = ?').get(userId);

    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const { is_admin, name } = req.body;

    if (typeof is_admin !== 'undefined') {
      db.prepare('UPDATE users SET is_admin = ? WHERE id = ?').run(is_admin ? 1 : 0, userId);
    }

    if (name) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, userId);
    }

    const updated = db.prepare('SELECT id, email, name, is_admin, created_at FROM users WHERE id = ?').get(userId);
    res.json({ user: { ...updated, is_admin: !!updated.is_admin } });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: '更新用户失败' });
  }
});

export default router;
