// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_page_check.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicPageCheck _$PublicPageCheckFromJson(Map<String, dynamic> json) =>
    PublicPageCheck(
      key: $enumDecode(_$PublicPageCheckKeyEnumMap, json['key']),
      ok: json['ok'] as bool,
    );

Map<String, dynamic> _$PublicPageCheckToJson(PublicPageCheck instance) =>
    <String, dynamic>{'key': instance.key, 'ok': instance.ok};

const _$PublicPageCheckKeyEnumMap = {
  PublicPageCheckKey.doctorReady: 'doctor_ready',
  PublicPageCheckKey.branchAddress: 'branch_address',
  PublicPageCheckKey.publicPhone: 'public_phone',
  PublicPageCheckKey.schedule: 'schedule',
};
