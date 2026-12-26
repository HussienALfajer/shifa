// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_notice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineNotice _$OfflineNoticeFromJson(Map<String, dynamic> json) =>
    OfflineNotice(
      code: $enumDecode(_$OfflineNoticeCodeEnumMap, json['code']),
      credit: json['credit'] == null
          ? null
          : Money.fromJson(json['credit'] as Map<String, dynamic>),
      owed: json['owed'] == null
          ? null
          : Money.fromJson(json['owed'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$OfflineNoticeToJson(OfflineNotice instance) =>
    <String, dynamic>{
      'code': instance.code,
      'credit': ?instance.credit,
      'owed': ?instance.owed,
    };

const _$OfflineNoticeCodeEnumMap = {
  OfflineNoticeCode.autoNoShowUndone: 'auto_no_show_undone',
  OfflineNoticeCode.overpaidToCredit: 'overpaid_to_credit',
  OfflineNoticeCode.creditGone: 'credit_gone',
  OfflineNoticeCode.allocatedOldest: 'allocated_oldest',
  OfflineNoticeCode.rateSuperseded: 'rate_superseded',
  OfflineNoticeCode.serviceInactive: 'service_inactive',
};
