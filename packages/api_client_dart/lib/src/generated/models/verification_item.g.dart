// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'verification_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VerificationItem _$VerificationItemFromJson(Map<String, dynamic> json) =>
    VerificationItem(
      city: json['city'] as String?,
      clinic: json['clinic'] as String?,
      id: json['id'] as String,
      kind: $enumDecode(_$VerificationItemKindEnumMap, json['kind']),
      name: json['name'] as String,
      since: DateTime.parse(json['since'] as String),
      state: $enumDecode(_$VerificationItemStateEnumMap, json['state']),
    );

Map<String, dynamic> _$VerificationItemToJson(VerificationItem instance) =>
    <String, dynamic>{
      'city': instance.city,
      'clinic': instance.clinic,
      'id': instance.id,
      'kind': instance.kind,
      'name': instance.name,
      'since': instance.since.toIso8601String(),
      'state': instance.state,
    };

const _$VerificationItemKindEnumMap = {
  VerificationItemKind.first: 'first',
  VerificationItemKind.resent: 'resent',
  VerificationItemKind.change: 'change',
  VerificationItemKind.place: 'place',
  VerificationItemKind.licence: 'licence',
};

const _$VerificationItemStateEnumMap = {
  VerificationItemState.notSent: 'not_sent',
  VerificationItemState.inReview: 'in_review',
  VerificationItemState.returned: 'returned',
  VerificationItemState.verified: 'verified',
  VerificationItemState.stopped: 'stopped',
  VerificationItemState.waiting: 'waiting',
  VerificationItemState.checked: 'checked',
};
