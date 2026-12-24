// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'listing.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Listing _$ListingFromJson(Map<String, dynamic> json) => Listing(
  checks: (json['checks'] as List<dynamic>)
      .map((e) => ListingCheck.fromJson(e as Map<String, dynamic>))
      .toList(),
  listed: json['listed'] as bool,
  since: json['since'] == null ? null : DateTime.parse(json['since'] as String),
);

Map<String, dynamic> _$ListingToJson(Listing instance) => <String, dynamic>{
  'checks': instance.checks,
  'listed': instance.listed,
  'since': instance.since?.toIso8601String(),
};
