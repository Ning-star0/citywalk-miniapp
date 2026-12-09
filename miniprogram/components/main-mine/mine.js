const { tabPanel } = require('../../services/main-tabs');
const controller = require('./controller');
Component(tabPanel(controller(wx, getApp), 'pendingMineTab'));
