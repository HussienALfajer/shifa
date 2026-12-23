// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'frozen_clinic.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FrozenClinic _$FrozenClinicFromJson(Map<String, dynamic> json) => FrozenClinic(
  address: json['address'] as String?,
  footer: json['footer'] as String?,
  logo: json['logo'] == null
      ? null
      : PrintLogo.fromJson(json['logo'] as Map<String, dynamic>),
  name: json['name'] as String,
  phones: (json['phones'] as List<dynamic>).map((e) => e as String).toList(),
  secondLine: json['secondLine'] as String?,
);

Map<String, dynamic> _$FrozenClinicToJson(FrozenClinic instance) =>
    <String, dynamic>{
      'address': instance.address,
      'footer': instance.footer,
      'logo': instance.logo,
      'name': instance.name,
      'phones': instance.phones,
      'secondLine': instance.secondLine,
    };
