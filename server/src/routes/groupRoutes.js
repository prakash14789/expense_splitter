const router = require('express').Router();
const groups = require('../controllers/groupController');
const expenses = require('../controllers/expenseController');
const payments = require('../controllers/paymentController');
const recurring = require('../controllers/recurringController');
const requireAuth = require('../middleware/requireAuth');

router.use(requireAuth);

router.post('/join', groups.joinGroup);
router.route('/').get(groups.listGroups).post(groups.createGroup);
router.route('/:groupId').get(groups.getGroup).delete(groups.deleteGroup);
router.post('/:groupId/leave', groups.leaveGroup);
router.route('/:groupId/expenses').post(expenses.createExpense);
router.route('/:groupId/expenses/:expenseId').put(expenses.updateExpense).delete(expenses.deleteExpense);
router.post('/:groupId/payments', payments.requestPayment);
router.post('/:groupId/payments/:paymentId/confirm', payments.confirmPayment);
router.post('/:groupId/payments/:paymentId/decline', payments.declinePayment);
router.post('/:groupId/recurring', recurring.createRecurring);
router.post('/:groupId/recurring/:billId/log', recurring.logRecurring);
router.delete('/:groupId/recurring/:billId', recurring.deleteRecurring);

module.exports = router;
