import { Router } from 'express';
import { requireAdmin, requireModule } from '../../middleware/rbac';
import { dashboardRouter } from './dashboard';
import { categoriesRouter } from './categories';
import { coloursRouter } from './colours';
import { productsRouter } from './products';
import { imagesRouter } from './images';
import { inventoryRouter } from './inventory';

/**
 * All admin routes require an admin session (password + email OTP token).
 * Module-level guards enforce OWNER full access / STAFF restricted modules.
 */
export const adminRouter = Router();

adminRouter.use(requireAdmin());

adminRouter.use('/dashboard', requireModule('dashboard'), dashboardRouter);
adminRouter.use('/categories', requireModule('catalog'), categoriesRouter);
adminRouter.use('/colours', requireModule('catalog'), coloursRouter);
adminRouter.use('/products', requireModule('catalog'), productsRouter);
adminRouter.use('/products', requireModule('catalog'), imagesRouter);
adminRouter.use('/inventory', requireModule('inventory'), inventoryRouter);
