import React, { useEffect, useRef, useState } from 'react';
import {
  loadPortalData,
  loadSession,
  savePortalData,
  saveSession,
  toDateKey,
} from '../../data/attendanceStore';
import {
  createPortalMember,
  deletePortalMember,
  fetchPortalState,
  logoutMilkModule,
  markAllPortalDelivered,
  updatePortalMember,
  upsertPortalAttendance,
  verifyModuleSession,
} from '../../modules/milkAttendance/services/milkAttendanceApi';
import SignInPage from './SignInPage';
import AdminPortal from './AdminPortal';
import CustomerPortal from './CustomerPortal';

export default function AttendancePortal({ onBackToStore }) {
  const [data, setData] = useState(() => loadPortalData());
  const [session, setSession] = useState(() => loadSession());
  const [storageMode, setStorageMode] = useState(null);
  const [syncError, setSyncError] = useState('');
  const pendingPatchesRef = useRef({});
  const patchTimersRef = useRef({});

  useEffect(() => {
    if (session?.role === 'admin' || !session) {
      savePortalData(data);
    }
  }, [data, session]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  useEffect(() => {
    let active = true;
    async function syncAuthenticatedPortal() {
      if (!session?.token) return;
      const valid = await verifyModuleSession(session);
      if (!active) return;
      if (!valid) {
        setSession(null);
        return;
      }
      try {
        const remote = await fetchPortalState(session);
        if (!active) return;
        if (Array.isArray(remote?.members) && remote?.attendance) {
          setData({ members: remote.members, attendance: remote.attendance });
        }
        setStorageMode(remote?.storageMode || null);
        setSyncError('');
      } catch (err) {
        if (active) setSyncError(err.message || 'Could not sync portal data from server.');
      }
    }
    syncAuthenticatedPortal();
    return () => {
      active = false;
    };
  }, [session?.role, session?.token]);

  const handleAddMember = async (member, rawPin) => {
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

    if (session?.token) {
      try {
        const res = await createPortalMember(session, member, rawPin);
        if (res?.member) {
          setData((prev) => ({
            members: prev.members.map((m) => (m.id === member.id ? res.member : m)),
            attendance: {
              ...prev.attendance,
              [res.member.id]: {
                ...(prev.attendance[member.id] || {}),
                ...(res.attendanceEntry && res.dateKey ? { [res.dateKey]: res.attendanceEntry } : {}),
              },
            },
          }));
        }
        setSyncError('');
      } catch (err) {
        setSyncError(err.message || 'Failed to save new member to cloud storage.');
      }
    }
  };

  const handleUpdateMember = (memberId, patch) => {
    if (session?.role !== 'admin') return;
    setData((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
    }));

    if (session?.token) {
      pendingPatchesRef.current[memberId] = {
        ...(pendingPatchesRef.current[memberId] || {}),
        ...patch,
      };
      clearTimeout(patchTimersRef.current[memberId]);
      patchTimersRef.current[memberId] = setTimeout(async () => {
        const mergedPatch = pendingPatchesRef.current[memberId];
        delete pendingPatchesRef.current[memberId];
        if (!mergedPatch) return;
        try {
          await updatePortalMember(session, memberId, mergedPatch);
          setSyncError('');
        } catch (err) {
          setSyncError(err.message || 'Failed to sync member edit.');
        }
      }, 450);
    }
  };

  const handleDeleteMember = async (memberId) => {
    if (session?.role !== 'admin') return;
    setData((prev) => {
      const nextAtt = { ...prev.attendance };
      delete nextAtt[memberId];
      return {
        members: prev.members.filter((m) => m.id !== memberId),
        attendance: nextAtt,
      };
    });

    if (session?.token) {
      try {
        await deletePortalMember(session, memberId);
        setSyncError('');
      } catch (err) {
        setSyncError(err.message || 'Failed to delete member from cloud storage.');
      }
    }
  };

  const handleSetAttendance = async (memberId, dateKey, record) => {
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

    if (session?.token) {
      try {
        await upsertPortalAttendance(session, memberId, dateKey, record);
        setSyncError('');
      } catch (err) {
        setSyncError(err.message || 'Failed to save attendance record.');
      }
    }
  };

  const handleMarkAllDelivered = async (dateKey) => {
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

    if (session?.token) {
      try {
        const res = await markAllPortalDelivered(session, dateKey);
        if (res?.attendance) {
          setData((prev) => ({ ...prev, attendance: res.attendance }));
        }
        setSyncError('');
      } catch (err) {
        setSyncError(err.message || 'Failed to save bulk attendance update.');
      }
    }
  };

  const handleSignOut = async () => {
    await logoutMilkModule(session);
    setSession(null);
    setSyncError('');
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

  const noticeBanner =
    syncError ||
    (storageMode === 'ephemeral-tmp'
      ? 'Running on temporary Vercel /tmp storage. Connect Upstash Redis (KV_REST_API_URL) in Vercel Storage so customer & attendance saves persist permanently.'
      : '');

  if (session.role === 'admin') {
    return (
      <>
        {noticeBanner && (
          <div className="mx-auto mt-3 max-w-[1360px] px-4 md:px-10">
            <div className="rounded-2xl border border-amber-400/40 bg-amber-950/70 px-4 py-2.5 text-xs font-medium text-amber-100 backdrop-blur-md">
              {noticeBanner}
            </div>
          </div>
        )}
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
      </>
    );
  }

  const currentMember = data.members.find((m) => m.id === session.memberId);
  if (!currentMember) {
    return (
      <SignInPage
        members={[]}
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
