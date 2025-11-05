import { Router } from 'express';
import auth from '../middlewares/auth.js';
import { addToMyList, getMyList, deleteFromMyList } from '../controllers/mylist.controller.js';

const mylistRouter = Router();

mylistRouter.post('/add', auth, addToMyList);
mylistRouter.get('/', auth, getMyList);
mylistRouter.delete('/delete', auth, deleteFromMyList);


export default mylistRouter;