import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/live',
      name: 'live',
      component: () => import('../views/LiveView.vue'),
    },
    {
      path: '/lappu',
      name: 'register',
      component: () => import('../views/RegisterView.vue'),
    },
    {
      path: '/lappu/oma',
      name: 'standalone-label',
      component: () => import('../views/StandaloneLabelView.vue'),
    },
    {
      // Standalone label QR target: /MIKA-TAMA-ON/MESHTASTIC (uppercase for a smaller QR).
      path: '/mika-tama-on/:network?',
      name: 'what-is-this',
      component: () => import('../views/WhatIsThisView.vue'),
      props: true,
    },
    {
      // Linked from the label QR code. The QR encodes /N/<CODE> in uppercase; routes are
      // case-insensitive, so both forms match.
      path: '/n/:code',
      name: 'node',
      component: () => import('../views/NodeView.vue'),
      props: true,
    },
    {
      // Owner's overview: one emailed link covers every node of the address.
      path: '/hallinta',
      name: 'manage-overview',
      component: () => import('../views/ManageOverviewView.vue'),
    },
    {
      path: '/hallinta/:code',
      name: 'manage',
      component: () => import('../views/ManageView.vue'),
      props: true,
    },
    {
      path: '/tietosuoja',
      name: 'privacy',
      component: () => import('../views/PrivacyView.vue'),
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue'),
    },
  ],
})

export default router
