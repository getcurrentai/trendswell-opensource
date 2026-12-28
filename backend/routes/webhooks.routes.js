const { z } = require('zod');
const { validate } = require('../utils/validate');
const {
  listWebhooks,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  sendTest,
  MAX_WEBHOOKS,
} = require('../services/webhook.service');

const router = require('express').Router();

const idParam = z.object({ id: z.coerce.number().int().positive() });
const name = z.string().trim().min(1, 'Give the webhook a name').max(60);
const url = z.string().trim().min(1).max(2000);

const sendList = async (res, extra = {}) =>
  res
    .status(200)
    .json({ ...extra, webhooks: await listWebhooks(), limit: MAX_WEBHOOKS });

router.get('/', async (req, res, next) => {
  try {
    return await sendList(res);
  } catch (error) {
    return next(error);
  }
});

router.post(
  '/',
  validate({
    body: z.object({ name, url, enabled: z.boolean().default(true) }),
  }),
  async (req, res, next) => {
    try {
      const webhook = await createWebhook(req.valid.body);
      return await sendList(res, { message: 'Webhook added.', webhook });
    } catch (error) {
      return next(error);
    }
  }
);

// Any of the three fields; the ones left out stay as they are.
router.patch(
  '/:id',
  validate({
    params: idParam,
    body: z
      .object({
        name: name.optional(),
        url: url.optional(),
        enabled: z.boolean().optional(),
      })
      .refine((body) => Object.values(body).some((v) => v !== undefined), {
        message: 'Nothing to change',
      }),
  }),
  async (req, res, next) => {
    try {
      const webhook = await updateWebhook(req.valid.params.id, req.valid.body);
      return await sendList(res, { message: 'Webhook saved.', webhook });
    } catch (error) {
      return next(error);
    }
  }
);

router.delete(
  '/:id',
  validate({ params: idParam }),
  async (req, res, next) => {
    try {
      await deleteWebhook(req.valid.params.id);
      return await sendList(res, { message: 'Webhook removed.' });
    } catch (error) {
      return next(error);
    }
  }
);

// Posts realistic sample results to one saved address.
router.post(
  '/:id/test',
  validate({ params: idParam }),
  async (req, res, next) => {
    try {
      const result = await sendTest(req.valid.params.id);
      return await sendList(res, { result });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
