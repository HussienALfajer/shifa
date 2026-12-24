// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'listing_check.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ListingCheck _$ListingCheckFromJson(Map<String, dynamic> json) => ListingCheck(
  detail: $enumDecodeNullable(_$ListingDetailEnumMap, json['detail']),
  key: $enumDecode(_$ListingCheckKeyEnumMap, json['key']),
  ok: json['ok'] as bool,
);

Map<String, dynamic> _$ListingCheckToJson(ListingCheck instance) =>
    <String, dynamic>{
      'detail': instance.detail,
      'key': instance.key,
      'ok': instance.ok,
    };

const _$ListingDetailEnumMap = {
  ListingDetail.notSent: 'not_sent',
  ListingDetail.inReview: 'in_review',
  ListingDetail.returned: 'returned',
  ListingDetail.stopped: 'stopped',
  ListingDetail.never: 'never',
  ListingDetail.suspended: 'suspended',
};

const _$ListingCheckKeyEnumMap = {
  ListingCheckKey.verified: 'verified',
  ListingCheckKey.agreed: 'agreed',
  ListingCheckKey.hasWeek: 'has_week',
  ListingCheckKey.clinicPublished: 'clinic_published',
  ListingCheckKey.entitled: 'entitled',
};
