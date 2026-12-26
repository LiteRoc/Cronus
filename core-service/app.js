const express = require('express');
const debug = require('debug')('app');
const morgan = require('morgan');
const path = require('path');
const WorkOrder = require('./src/models/WorkOrder');
const expressLayouts = require('express-ejs-layouts');
const { authenticateToken } = require('./src/middleware/authMiddleware');
require('dotenv').config(); // Load environment variables
//require('./src/cronJobs/cronJobs'); // Initialize all cron jobs
//const { scheduleMaintenanceJobs } = require('./src/cronJobs/cronJobs');
const { startLifecycleScheduling } = require('./src/cronJobs/index'); // Legacy cron gate remains separate.
const cors = require('cors');

const connectDB = require('./src/config/db'); // MongoDB connection logic
connectDB().then(startLifecycleScheduling).catch(() => {
    // Scheduler startup failures must not become unhandled rejections or expose DB errors.
    console.error(JSON.stringify({ job: 'lifecycle-cache', event: 'registration_error',
        timestamp: new Date().toISOString(), reason: 'startup_registration_failed' }));
}); // Lifecycle waits for DB readiness; no startup refresh.

require('./src/models/discriminators/TestEquipment');
require('./src/models/discriminators/InfusionPump');
require('./src/models/discriminators/Ventilator');
require('./src/models/discriminators/PatientMonitor');
require('./src/models/discriminators/AnesthesiaMachine');
require('./src/models/discriminators/Autoclave');
require('./src/models/discriminators/WasherDisinfector');
require('./src/models/discriminators/ImagingDevice');
require('./src/models/discriminators/TempSensor');

const app = express();

const assetRouter = require('./src/routers/assetsRouter');
const templateRouter = require('./src/routers/templatesRouter');
const workOrderRouter = require('./src/routers/workOrderRouter');
const authRouter = require('./src/routers/authRouter');
const userRouter = require('./src/routers/userRouter');
const reportRouter = require('./src/routers/reportRouter');
const partRouter = require('./src/routers/partRouter');
const supplierRouter = require('./src/routers/supplierRouter');
const procedureRouter = require('./src/routers/procedureRouter');
const taskRouter = require('./src/routers/taskRouter');
const dashboardRouter = require('./src/routers/dashboardRouter');
const { title } = require('process');
const vendorRouter = require('./src/routers/vendorRouter');
//const contractRouter = require('./src/routers/contractRouter');
//onst contractAnalysisRouter = require('./src/routers/contractAnalysisRouter');
//const portalRouter = require('./src/routers/portalRouter');
const facilityRouter = require('./src/routers/facilityRouter');
const departmentRouter = require('./src/routers/departmentRouter');
const manufacturerRouter = require('./src/routers/manufacturerRouter');
const contactRouter = require('./src/routers/contactRouter');
const followUpRouter = require('./src/routers/followUpRouter');
const interactionRouter = require('./src/routers/interactionRouter');
const { attachContractClient } = require('./src/middleware/forwardContractHeaders');

// View Engine
app.set('views', './src/views');
app.set('view engine', 'ejs');

// Use express-ejs-layouts
app.use(expressLayouts);

// Set the default layout file
app.set('layout', 'layout'); // The layout file should be named layout.ejs and stored in views

// Allow requests from the React development server
app.use(cors({
    origin: [
	'http://localhost:5173',
	'http://192.168.1.185:5173'
	],
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'], // Allow these HTTP methods
    allowedHeaders: [ 'Content-Type', 'Authorization', 'x-facility-id'], // Allow necessary headers
    credentials: true, // If using cookies/auth
  }));

// Middleware
app.use(morgan('tiny'));
app.use(express.json()); // Enable JSON body parsing
app.use(express.urlencoded({ extended: true })); // Optional, for form submissions
app.use(express.static(path.join(__dirname, '/public')));

// Routers
app.use('/qa', require('./src/routers/qaRouter'));
// Apply to every mounted operational route, including nested asset work orders.
app.use(['/assets', '/templates', '/internal-cost-rates', '/workorders', '/parts',
  '/reports', '/dashboard', '/vendors', '/suppliers', '/procedures', '/tasks',
  '/manufacturers', '/facilities', '/departments', '/contacts', '/interactions', '/followups'],
  authenticateToken, require('./src/middleware/financialBoundary'));

app.use('/assets', assetRouter); // All asset-related routes, including nested work order routes
app.use('/templates', templateRouter);
app.use('/internal-cost-rates', require('./src/routers/internalCostRateRouter'));
app.use('/workorders', workOrderRouter); // path to view all Work Orders
app.use('/auth', authRouter); // All authentication routes will start with `/auth`
app.use('/users', userRouter);
app.use('/reports', reportRouter);
app.use('/parts', partRouter);
app.use('/suppliers', supplierRouter.supplierJsonErrorHandler, supplierRouter);
app.use('/procedures', procedureRouter);
app.use('/tasks', taskRouter);
app.use('/dashboard', dashboardRouter);
app.use('/vendors', vendorRouter.vendorJsonErrorHandler, vendorRouter);
//app.use('/contracts', contractRouter);
//app.use('/contract-analysis', contractAnalysisRouter);
//app.use('/portal/', portalRouter);
app.use('/facilities', facilityRouter);
app.use('/departments', departmentRouter);
app.use('/manufacturers', manufacturerRouter);
app.use('/contacts', contactRouter.contactJsonErrorHandler, contactRouter);
app.use('/followups', followUpRouter.followUpJsonErrorHandler, followUpRouter);
app.use('/interactions', interactionRouter.interactionJsonErrorHandler, interactionRouter);

//scheduleMaintenanceJobs();

// Root Route
app.get('/', async (req, res) => {
    const chalk = (await import('chalk')).default;
    res.render('index', { layout: false, title: 'Home' });
});

const PORT = process.env.PORT || 3000;

// Server Start
app.listen(PORT, async () => {
    const chalk = (await import('chalk')).default;
    debug(`listening on port ${chalk.green(PORT)}`);
});

// Route to fetch all work orders
app.get('/workorders', async (req, res) => {
    try {
        const workOrders = await WorkOrder.find({}); // Fetch all work orders
        res.status(200).json(workOrders);
    } catch (error) {
        console.error('Error fetching all work orders:', error.message);
        res.status(500).json({ error: 'Error fetching all work orders' });
    }
});

// protected route that only authenticate users can access ... redirected here once logged in
app.get('/dashboard', authenticateToken, (req, res) => {
    console.log('User accessing dashboard:', req.user); // Debug log
    console.log('Users role:', req.user.role); // Debug log
    res.render('dashboard', { user: req.user, title: 'User Dashboard' }); // Pass user info to the dashboard page
});
