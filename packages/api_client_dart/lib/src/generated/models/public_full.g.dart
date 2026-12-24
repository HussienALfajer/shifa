// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_full.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicFull _$PublicFullFromJson(Map<String, dynamic> json) => PublicFull(
  opensAt: json['opensAt'] == null
      ? null
      : DateTime.parse(json['opensAt'] as String),
);

Map<String, dynamic> _$PublicFullToJson(PublicFull instance) =>
    <String, dynamic>{'opensAt': instance.opensAt?.toIso8601String()};
