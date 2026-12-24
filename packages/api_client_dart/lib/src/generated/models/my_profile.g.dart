// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_profile.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyProfile _$MyProfileFromJson(Map<String, dynamic> json) => MyProfile(
  name: json['name'] as String,
  phoneE164: json['phoneE164'] as String,
  phoneVerifiedAt: json['phoneVerifiedAt'] == null
      ? null
      : DateTime.parse(json['phoneVerifiedAt'] as String),
  userId: json['userId'] as String,
);

Map<String, dynamic> _$MyProfileToJson(MyProfile instance) => <String, dynamic>{
  'name': instance.name,
  'phoneE164': instance.phoneE164,
  'phoneVerifiedAt': instance.phoneVerifiedAt?.toIso8601String(),
  'userId': instance.userId,
};
