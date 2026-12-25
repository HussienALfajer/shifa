import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/look.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/account.dart';
import 'package:patient_app/src/screens/account/look_screen.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/shell/bell.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «حسابي»: the holder, their family, who sees what, this phone, and the way
/// out (board `A11bSettings`).
class AccountScreen extends ConsumerStatefulWidget {
  /// The fifth tab.
  const new({super.key});

  @override
  ConsumerState<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends ConsumerState<AccountScreen> with Pressing {
  Future<void> _signOut() async {
    final words = context.words;
    final unsent = ref.read(waitingChangesProvider).value ?? const {};
    final yes = await confirmSheet(
      context,
      title: words.patientAppSignOutAsk,
      body: [
        Say(words.patientAppSignOutText),
        if (unsent.values.any((change) => change.refused == null))
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.warning,
            title: words.patientAppSignOutUnsentTitle,
            text: words.patientAppSignOutUnsentText,
          ),
      ],
      confirm: words.patientAppSignOutConfirm,
      cancel: words.patientAppSignOutStay,
    );
    if (!yes || !mounted) return;
    await press(ref.read(accountProvider.notifier).signOut);
  }

  static ShifaRow _go(
    BuildContext context,
    String title,
    ShifaGlyphData glyph,
    String? way, {
    String? now,
  }) => ShifaRow(
    title: title,
    subtitle: now,
    leading: ShifaIconBox(glyph),
    onPressed: way == null ? null : () => unawaited(context.push(way)),
  );

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final account = ref.watch(accountProvider).value;
    final holder = ref.watch(
      familyProvider.select((family) => family.value?.holder),
    );
    final notices = ref.watch(thisPhoneProvider);
    final lock = ref.watch(fileLockSettingProvider);
    final health = holder == null ? null : Routes.health(holder.id);
    final openings = holder == null ? null : Routes.openings(holder.id);
    ShifaRow go(String t, ShifaGlyphData g, String? way, {String? now}) =>
        _go(context, t, g, way, now: now);
    return AppPage(
      title: words.patientAppTabAccount,
      root: true,
      actions: const [InboxBell()],
      children: [
        _Holder(name: holder?.name.full, account: account),
        ShifaRowList(
          rows: [
            go(
              words.patientAppFamilyTitle,
              ShifaGlyphs.people,
              Routes.family,
              now: account == null
                  ? null
                  : words.patientAppSettingsPeople(count: account.family),
            ),
            go(words.patientAppSettingsHealth, ShifaGlyphs.smile, health),
          ],
        ),
        Stacked(
          children: [
            Say.heading(words.patientAppSettingsSee),
            ShifaRowList(
              rows: [
                go(
                  words.patientAppViewersTitle,
                  ShifaGlyphs.eye,
                  Routes.viewers,
                  now: account == null
                      ? null
                      : words.patientAppSettingsViewers(
                          count: account.fileViewers,
                        ),
                ),
                go(
                  words.patientAppSettingsOpenings,
                  ShifaGlyphs.list,
                  openings,
                  now: words.patientAppSettingsLastMonths(
                    months: words.patientAppMonths(count: 12),
                  ),
                ),
              ],
            ),
          ],
        ),
        ShifaRowList(
          rows: [
            go(
              words.patientAppSettingsNotices,
              ShifaGlyphs.bell,
              Routes.notices,
              now: !notices.known
                  ? null
                  : notices.off
                  ? words.patientAppSettingsNoticesOff
                  : notices.reached
                  ? words.patientAppSettingsNoticesOn
                  : words.patientAppSettingsNoticesInApp,
            ),
            go(
              words.patientAppSettingsLock,
              ShifaGlyphs.fingerprint,
              Routes.lock,
              now: lock == null
                  ? null
                  : lock
                  ? words.patientAppSettingsOn
                  : words.patientAppSettingsOff,
            ),
            go(
              words.patientAppSettingsLook,
              ShifaGlyphs.sun,
              Routes.look,
              now: lookName(words, ref.watch(lookProvider)),
            ),
            go(
              words.patientAppSettingsDevices,
              ShifaGlyphs.device,
              Routes.devices,
              now: account == null
                  ? null
                  : words.patientAppSettingsDevicesCount(
                      count: account.devices,
                    ),
            ),
          ],
        ),
        ShifaRowList(
          rows: [
            go(words.patientAppSettingsPhone, ShifaGlyphs.phone, Routes.phone),
            go(
              words.patientAppSettingsPrivacy,
              ShifaGlyphs.shield,
              Routes.privacy,
            ),
            // Inside the tab: its pages keep the bar below.
            ShifaRow(
              title: words.patientAppAboutTitle,
              leading: const ShifaIconBox(ShifaGlyphs.info),
              onPressed: () => context.go(Routes.about),
            ),
          ],
        ),
        ShifaRowList(
          rows: [
            ShifaRow(
              title: words.patientAppSignOut,
              leading: const ShifaIconBox(ShifaGlyphs.signOut),
              chevron: false,
              onPressed: busy ? null : _signOut,
            ),
          ],
        ),
      ],
    );
  }
}

class _Holder extends ConsumerWidget {
  const new({required this.name, required this.account});

  final String? name;
  final Account? account;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final name = this.name;
    final own = ref.watch(ownPhoneProvider).value;
    final phone = own == null ? account?.phoneMasked : phoneText(own);
    if (name == null && phone == null) return const ShifaSkeletonCard();
    return ShifaCard(
      child: Row(
        spacing: context.shifa.spacing.space3,
        children: [
          if (name != null)
            ShifaAvatar(name: name, size: ShifaAvatarSize.lg, decorative: true),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (name != null) Say.strong(name),
                if (phone != null)
                  // A number broken over two lines reads as two numbers.
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Say.quiet(own == null ? ltr(phone) : phone),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
