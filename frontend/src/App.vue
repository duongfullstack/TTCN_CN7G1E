<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import Navbar from './components/Navbar.vue';
import ToastContainer from './components/ToastContainer.vue';
import ConfirmModal from './components/ConfirmModal.vue';
import { useAuth } from './composables/useAuth';

const route = useRoute();
const { isAuthenticated, fetchMe } = useAuth();
const showNavbar = computed(() => !route.meta.guestOnly);

onMounted(() => {
  if (isAuthenticated.value) {
    void fetchMe().catch(() => {
      // Handled gracefully by axios interceptor or offline fallback
    });
  }
});
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
    <Navbar v-if="showNavbar" />
    <router-view />
    <ToastContainer />
    <ConfirmModal />
  </div>
</template>
