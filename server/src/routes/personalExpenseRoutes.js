const router = require('express').Router();
const ctrl = require('../controllers/personalExpenseController');
const requireAuth = require('../middleware/requireAuth');

router.use(requireAuth);

router.route('/').get(ctrl.listPersonalExpenses).post(ctrl.createPersonalExpense);
router.route('/:id').put(ctrl.updatePersonalExpense).delete(ctrl.deletePersonalExpense);

module.exports = router;
