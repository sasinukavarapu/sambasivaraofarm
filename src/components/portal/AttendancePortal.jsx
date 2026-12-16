import React, { useEffect, useState } from 'react';
import {
  loadPortalData,
  loadSession,
  savePortalData,
  saveSession,
  toDateKey,
} from '../../data/attendanceStore';
import {
  logoutMilkModule,
  verifyModuleSession,
} from '../../modules/milkAttendance/services/milkAttendanceApi';
import SignInPage from './SignInPage';
import AdminPortal from './AdminPortal';
import CustomerPortal from './CustomerPortal';

export default function AttendancePortal({ onBackToStore }) {
  const [data, setData] = useState(() => loadPortalData());
  const [session, setSession] = useState(() => loadSession());

  useEffect(() => {
    savePortalData(data);
  }, [data]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      if (session?.role === 'admin' && session?.token) {
        const valid = await verifyModuleSession(session);
        if (active && !valid) setSession(null);
      }
    }
    checkAuth();
    return () => {
      active = false;
    };
  }, [session?.role, session?.token]);

  const handleAddMember = (member) => {
    if (session?.role !== 'admin') return;
    const todayKey = toDateKey(new Date());
    setData((prev) => ({
      members: [member, ...prev.members],
      attendance: {
        ...prev.attendance,
        [member.id]: {
          [todayKey]: {
            status: 'delivered',
            milkLitres: member.milkLitres,
            gheePackets: 0,
            note: 'Joined Sambasiva Dawn Route',
          },
        },
      },
    }));
  };

  const handleUpdateMember = (memberId, patch) => {
    if (session?.role !== 'admin') return;
    setData((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
    }));
  };

  const handleDeleteMember = (memberId) => {
    if (session?.role !== 'admin') return;
    setData((prev) => {
      const nextAtt = { ...prev.attendance };
      delete nextAtt[memberId];
      return {
        members: prev.members.filter((m) => m.id !== memberId),
        attendance: nextAtt,
      };
    });
  };

  const handleSetAttendance = (memberId, dateKey, record) => {
    if (session?.role !== 'admin') return;
    setData((prev) => ({
      ...prev,
      attendance: {
        ...prev.attendance,
        [memberId]: {
          ...(prev.attendance[memberId] || {}),
          [dateKey]: record,
        },
      },
    }));
  };

  const handleMarkAllDelivered = (dateKey) => {
    if (session?.role !== 'admin') return;
    setData((prev) => {
      const nextAtt = { ...prev.attendance };
      prev.members.forEach((m) => {
        if (!m.active) return;
        const existing = nextAtt[m.id]?.[dateKey];
        nextAtt[m.id] = {
          ...(nextAtt[m.id] || {}),
          [dateKey]: {
            status: 'delivered',
            milkLitres: existing?.milkLitres || m.milkLitres,
            gheePackets: existing?.gheePackets ?? existing?.gheeJars ?? 0,
            note: existing?.note || 'Morning doorstep drop · 5:45 AM',
          },
        };
      });
      return { ...prev, attendance: nextAtt };
    });
  };

  const handleSignOut = async () => {
    await logoutMilkModule(session);
    setSession(null);
  };

  if (!session) {
    return (
      <SignInPage
        members={data.members}
        onSignIn={setSession}
        onBackToStore={onBackToStore}
      />
    );
  }

  if (session.role === 'admin') {
    return (
      <AdminPortal
        session={session}
        data={data}
        onAddMember={handleAddMember}
        onUpdateMember={handleUpdateMember}
        onDeleteMember={handleDeleteMember}
        onSetAttendance={handleSetAttendance}
        onMarkAllDelivered={handleMarkAllDelivered}
        onSignOut={handleSignOut}
        onBackToStore={onBackToStore}
      />
    );
  }

  const currentMember = data.members.find((m) => m.id === session.memberId);
  if (!currentMember) {
    // Member was removed by Admin -> sign out cleanly
    return (
      <SignInPage
        members={data.members}
        onSignIn={setSession}
        onBackToStore={onBackToStore}
      />
    );
  }

  return (
    <CustomerPortal
      member={currentMember}
      memberAttendance={data.attendance[currentMember.id] || {}}
      onSignOut={handleSignOut}
      onBackToStore={onBackToStore}
    />
  );
}
